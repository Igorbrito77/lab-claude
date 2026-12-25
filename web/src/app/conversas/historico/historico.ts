import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { formatarDataHora } from '../../comum/formato';
import { Mensagem } from '../conversas.query';

/** Quanto falta rolar para ainda valer como o fim da conversa. */
const FOLGA_EM_PX = 64;

/** Como a tela estava antes de chegarem mensagens. */
interface Lugar {
  primeira: number;
  ultima: number;
  /** Posição da primeira mensagem dentro da área. */
  topo: number;
  noFim: boolean;
}

/**
 * As mensagens, em uma área própria de rolagem. Abre no fim e, quando a lista muda, decide para onde a tela
 * vai: anteriores não tiram do lugar o que a pessoa lê, e uma nova só leva ao fim quem já estava nele.
 */
@Component({
  selector: 'app-historico',
  templateUrl: './historico.html',
  styleUrl: './historico.scss',
})
export class Historico {
  /** Da mais antiga à mais nova, sem falhas na numeração. */
  readonly mensagens = input.required<Mensagem[]>();
  /** Nome da outra pessoa. */
  readonly outro = input.required<string>();
  readonly buscandoAnteriores = input(false);
  readonly falhaNasAnteriores = input(false);
  readonly verAnteriores = output<void>();

  protected readonly formatarDataHora = formatarDataHora;
  protected readonly temAnteriores = computed(() => this.mensagens()[0]?.numero > 1);
  /** Chegou uma enquanto a pessoa lia as antigas. */
  protected readonly temNova = signal(false);
  /** O que o leitor de tela anuncia. A lista em si não, senão ele leria também as anteriores que chegam. */
  protected readonly aviso = signal<{ numero: number; texto: string } | null>(null);

  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');
  private lugar?: Lugar;
  /** Na última vez em que a pessoa ou a tela rolou. */
  private paradaNoFim = true;

  constructor() {
    const aoSair = inject(DestroyRef);
    // A área encolhe quando o campo mostra um aviso ou o celular gira. O jsdom não tem o observador.
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(() => this.paradaNoFim && this.irAoFim());
      observador.observe(this.area().nativeElement);
      aoSair.onDestroy(() => observador.disconnect());
    });
    // Um effect de componente roda depois que a lista muda e antes de o template dele mudar na tela.
    effect(() => {
      this.mensagens();
      untracked(() => this.lugar && this.medir(this.lugar));
    });
    afterRenderEffect(() => {
      const mensagens = this.mensagens();
      untracked(() => this.acomodar(mensagens));
    });
  }

  protected irParaNova(): void {
    this.irAoFim();
    // O botão some. Sem isto, quem usa teclado perde o foco.
    this.focar();
  }

  protected aoRolar(): void {
    this.paradaNoFim = this.estaNoFim();
    if (this.temNova() && this.paradaNoFim) this.temNova.set(false);
  }

  private medir(lugar: Lugar): void {
    lugar.topo = this.topoDa(0);
    lugar.noFim = this.estaNoFim();
  }

  private acomodar(mensagens: Mensagem[]): void {
    if (!mensagens.length) return;
    const antes = this.lugar;
    const primeira = mensagens[0].numero;
    const ultima = mensagens.at(-1)!.numero;
    this.lugar = { primeira, ultima, topo: 0, noFim: true };
    if (!antes) return this.irAoFim();

    if (primeira < antes.primeira) {
      const deslocamento = this.topoDa(antes.primeira - primeira) - antes.topo;
      this.area().nativeElement.scrollTop += deslocamento;
      // O botão das anteriores some quando não há mais nenhuma.
      if (primeira === 1) this.focar();
    }
    const novas = mensagens.filter(({ numero }) => numero > antes.ultima);
    if (novas.length) this.receber(novas, antes.noFim);
  }

  private receber(novas: Mensagem[], estavaNoFim: boolean): void {
    const doOutro = novas.filter(({ minha }) => !minha);
    const { numero, texto } = doOutro.at(-1) ?? novas.at(-1)!;
    this.aviso.set({
      numero,
      texto: doOutro.length ? `Nova mensagem de ${this.outro()}: ${texto}` : 'Mensagem enviada.',
    });
    // Quem acabou de enviar quer ver a própria mensagem.
    if (estavaNoFim || doOutro.length < novas.length) this.irAoFim();
    else this.temNova.set(true);
  }

  private irAoFim(): void {
    const area = this.area().nativeElement;
    area.scrollTop = area.scrollHeight;
    this.paradaNoFim = true;
    this.temNova.set(false);
  }

  private estaNoFim(): boolean {
    const { scrollHeight, scrollTop, clientHeight } = this.area().nativeElement;
    return scrollHeight - scrollTop - clientHeight <= FOLGA_EM_PX;
  }

  private topoDa(posicao: number): number {
    return this.area().nativeElement.querySelectorAll('li')[posicao]?.offsetTop ?? 0;
  }

  private focar(): void {
    this.area().nativeElement.focus({ preventScroll: true });
  }
}
