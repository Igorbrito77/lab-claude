import { computed, DOCUMENT, inject, Injectable, InjectionToken, signal } from '@angular/core';

/** O valor entra na compilação: vem do .env no `npm start` e fica vazio no build e nos testes. */
declare const CHAVE_GOOGLE_MAPS: string;

export const CHAVE_DO_MAPA = new InjectionToken<string>('CHAVE_DO_MAPA', {
  providedIn: 'root',
  factory: () => CHAVE_GOOGLE_MAPS,
});

export interface Posicao {
  lat: number;
  lng: number;
}

export interface Area {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** Da API do Google, só o que é usado aqui. */
export interface MapaDoGoogle {
  setCenter(posicao: Posicao): void;
  setZoom(zoom: number): void;
  fitBounds(area: Area): void;
  addListener(evento: 'tilesloaded', aoOcorrer: () => void): unknown;
}

export interface MarcadorDoGoogle {
  map: MapaDoGoogle | null;
  position: Posicao | null;
}

export interface BibliotecasDoGoogle {
  Map: new (elemento: HTMLElement, opcoes: object) => MapaDoGoogle;
  AdvancedMarkerElement: new () => MarcadorDoGoogle;
}

export interface JanelaComGoogle {
  google?: { maps: { importLibrary(nome: 'maps' | 'marker'): Promise<unknown> } };
  gm_authFailure?: () => void;
  aoCarregarGoogleMaps?: () => void;
}

/** Carrega o Google Maps uma vez por página. */
@Injectable({ providedIn: 'root' })
export class GoogleMaps {
  private readonly chave = inject(CHAVE_DO_MAPA);
  private readonly documento = inject(DOCUMENT);
  private readonly chaveRecusada = signal(false);
  private bibliotecas?: Promise<BibliotecasDoGoogle>;

  /** Falso sem chave, ou depois que o Google a recusa. */
  readonly disponivel = computed(() => !!this.chave && !this.chaveRecusada());

  carregar(): Promise<BibliotecasDoGoogle> {
    this.bibliotecas ??= this.baixar().catch((erro) => {
      // Permite tentar de novo no próximo endereço.
      this.bibliotecas = undefined;
      throw erro;
    });
    return this.bibliotecas;
  }

  private async baixar(): Promise<BibliotecasDoGoogle> {
    const janela = this.documento.defaultView as unknown as JanelaComGoogle;
    await new Promise<void>((resolve, reject) => {
      // São os nomes que o Google chama: o primeiro é fixo, e o segundo vai no endereço do script.
      janela.gm_authFailure = () => this.chaveRecusada.set(true);
      janela.aoCarregarGoogleMaps = resolve;

      const parametros = new URLSearchParams({
        key: this.chave,
        loading: 'async',
        callback: 'aoCarregarGoogleMaps',
        language: 'pt-BR',
        region: 'BR',
      });
      const script = this.documento.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?${parametros}`;
      script.async = true;
      script.onerror = () => {
        script.remove();
        reject(new Error('O Google Maps não carregou'));
      };
      this.documento.head.append(script);
    });
    const { maps } = janela.google!;
    const [mapa, marcador] = await Promise.all([
      maps.importLibrary('maps') as Promise<Pick<BibliotecasDoGoogle, 'Map'>>,
      maps.importLibrary('marker') as Promise<Pick<BibliotecasDoGoogle, 'AdvancedMarkerElement'>>,
    ]);
    return { Map: mapa.Map, AdvancedMarkerElement: marcador.AdvancedMarkerElement };
  }
}
