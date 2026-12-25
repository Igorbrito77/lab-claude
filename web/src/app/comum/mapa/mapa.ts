import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { from, map, of, switchMap, timeout } from 'rxjs';
import { BibliotecasDoGoogle, GoogleMaps, MapaDoGoogle, MarcadorDoGoogle } from './google-maps';
import { EnderecoDoMapa, LocalizacaoService, Lugar } from './localizacao.service';

const ESPERA_MAXIMA_EM_MS = 10_000;
const ZOOM_DO_ENDERECO = 17;

const AVISOS = {
  indisponivel: 'Mapa indisponível no momento',
  'sem-endereco': 'Preencha o endereço para ver o mapa',
  carregando: 'Carregando mapa...',
  'nao-encontrado': 'Endereço não encontrado no mapa',
};
type Situacao = keyof typeof AVISOS | 'exato' | 'aproximado';

const mostraMapa = (situacao?: Situacao) => situacao === 'exato' || situacao === 'aproximado';

/** Mapa de um endereço. Serve só para olhar: nada do que acontece nele volta para a tela. */
@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.html',
  styleUrl: './mapa.scss',
  host: { role: 'region', 'aria-label': 'Mapa' },
})
export class Mapa {
  private readonly google = inject(GoogleMaps);
  private readonly localizacao = inject(LocalizacaoService);
  private readonly destruicao = inject(DestroyRef);

  /** Sem valor enquanto faltar UF ou cidade. */
  readonly endereco = input.required<EnderecoDoMapa | undefined>();

  private readonly quadro = viewChild.required<ElementRef<HTMLElement>>('quadro');
  private mapa?: MapaDoGoogle;
  private marcador?: MarcadorDoGoogle;
  private readonly naoDesenhou = signal(false);

  /** Localiza antes de carregar o mapa: se a busca falhar, nenhum mapa é gasto do limite diário. */
  private readonly busca = rxResource({
    params: () => (this.google.disponivel() ? this.endereco() : undefined),
    stream: ({ params }) =>
      this.localizacao.localizar(params).pipe(
        switchMap((lugar) =>
          lugar
            ? from(this.google.carregar()).pipe(
                timeout(ESPERA_MAXIMA_EM_MS),
                map((bibliotecas) => ({ lugar, bibliotecas })),
              )
            : of(null),
        ),
      ),
  });

  private readonly situacaoAtual = computed<Situacao>(() => {
    if (!this.google.disponivel() || this.naoDesenhou() || this.busca.error()) {
      return 'indisponivel';
    }
    if (!this.endereco()) return 'sem-endereco';
    if (!this.busca.hasValue()) return 'carregando';
    const achado = this.busca.value();
    if (!achado) return 'nao-encontrado';
    return achado.lugar.exato ? 'exato' : 'aproximado';
  });
  /** Ao trocar de endereço, o mapa que está na tela só sai quando o novo chega. */
  protected readonly situacao = linkedSignal<Situacao, Situacao>({
    source: this.situacaoAtual,
    computation: (atual, anterior) =>
      atual === 'carregando' && mostraMapa(anterior?.value) ? anterior!.value : atual,
  });
  protected readonly aviso = computed(() => {
    const situacao = this.situacao();
    return situacao === 'exato' || situacao === 'aproximado' ? '' : AVISOS[situacao];
  });

  constructor() {
    afterRenderEffect(() => {
      const achado = this.busca.hasValue() ? this.busca.value() : null;
      if (achado) this.mostrar(achado.lugar, achado.bibliotecas);
    });
  }

  private mostrar({ exato, posicao, area }: Lugar, bibliotecas: BibliotecasDoGoogle): void {
    this.mapa ??= this.abrir(bibliotecas);
    if (exato) {
      this.mapa.setCenter(posicao);
      this.mapa.setZoom(ZOOM_DO_ENDERECO);
    } else {
      this.mapa.fitBounds(area);
    }
    this.marcador ??= new bibliotecas.AdvancedMarkerElement();
    this.marcador.position = posicao;
    this.marcador.map = exato ? this.mapa : null;
  }

  private abrir({ Map }: BibliotecasDoGoogle): MapaDoGoogle {
    const mapa = new Map(this.quadro().nativeElement, {
      mapId: 'DEMO_MAP_ID', // o marcador exige um id, e este é o de testes do Google
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: false,
      gestureHandling: 'cooperative', // rolar a página não mexe no mapa
    });
    // Nem toda falha do Google vem com aviso: a que não vem aparece como um mapa que não desenha.
    const espera = setTimeout(() => this.naoDesenhou.set(true), ESPERA_MAXIMA_EM_MS);
    mapa.addListener('tilesloaded', () => {
      clearTimeout(espera);
      this.naoDesenhou.set(false);
    });
    this.destruicao.onDestroy(() => clearTimeout(espera));
    return mapa;
  }
}
