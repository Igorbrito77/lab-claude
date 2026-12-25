import {
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  defer,
  EMPTY,
  exhaustMap,
  expand,
  firstValueFrom,
  fromEvent,
  map,
  Observable,
  retry,
  startWith,
  Subject,
  switchMap,
  take,
  tap,
} from 'rxjs';
import { aCada } from '../../comum/a-cada';
import { lerErro } from '../../comum/erro-api';
import { ContagensService } from '../../contagens/contagens.service';
import { SessaoService } from '../../sessao/sessao.service';
import { AssuntoDaConversa } from '../assunto/assunto-da-conversa';
import { CONVERSA_INICIADA } from '../conversa-iniciada';
import { Mensagem, MENSAGENS_POR_CONSULTA } from '../conversas.query';
import { ConversasService } from '../conversas.service';
import { Escrever } from '../escrever/escrever';
import { Historico } from '../historico/historico';

/** Sobra tempo de resposta para o prazo de 5 segundos da RN18. */
const INTERVALO_EM_MS = 3000;

/**
 * Uma conversa que já tem mensagens, para qualquer um dos dois participantes. Enquanto estiver à vista,
 * pergunta pelas novas e marca como lido o que mostra. Se a sessão acabar, ela para, e a pessoa continua
 * aqui com o que digitou até tentar enviar.
 */
@Component({
  selector: 'app-detalhe-conversa',
  imports: [AssuntoDaConversa, Escrever, Historico, RouterLink],
  templateUrl: './detalhe-conversa.html',
  styleUrl: '../conversa.scss',
})
export class DetalheConversa {
  private readonly servico = inject(ConversasService);
  private readonly contagens = inject(ContagensService);
  private readonly sessao = inject(SessaoService);
  private readonly documento = inject(DOCUMENT);

  /** Parâmetro da rota. */
  readonly id = input.required<string>();

  /** Acabou de enviar a primeira mensagem, e pode querer escrever outra. */
  protected readonly iniciada =
    inject(Router).currentNavigation()?.extras.info === CONVERSA_INICIADA;

  protected readonly consulta = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.servico.abrir(params),
  });
  /** Não existe ou é de outras pessoas. */
  protected readonly naoEncontrada = computed(
    () => lerErro(this.consulta.error()).codigo === 'CONVERSA_NAO_ENCONTRADA',
  );
  /** Começa com as mais novas e cresce para os dois lados, sempre sem falhas na numeração. */
  protected readonly mensagens = linkedSignal<Mensagem[]>(() =>
    this.consulta.hasValue() ? this.consulta.value().mensagens : [],
  );
  protected readonly anteriores = linkedSignal<string, 'paradas' | 'buscando' | 'falharam'>({
    source: this.id,
    computation: () => 'paradas',
  });

  /** O id da conversa que está na tela, enquanto houver login. */
  private readonly aberta = computed(() =>
    this.consulta.hasValue() && this.sessao.proprietario() ? this.id() : null,
  );
  /** A pessoa enviou uma mensagem, e não deve esperar o intervalo para vê-la. */
  private readonly enviada = new Subject<void>();

  private readonly aVista = toSignal(
    fromEvent(this.documento, 'visibilitychange').pipe(map(() => !this.documento.hidden)),
    { initialValue: !this.documento.hidden },
  );
  /** Até que mensagem a API confirmou a leitura. */
  private readonly lidaAte = linkedSignal({ source: this.id, computation: () => 0 });
  /** Até onde falta marcar: ao abrir, tudo; depois, só quando a outra pessoa escreve. */
  private readonly aMarcar = computed(() => {
    if (!this.aberta() || !this.aVista()) return null;
    const mensagens = this.mensagens();
    const ultima = this.lidaAte() ? mensagens.findLast(({ minha }) => !minha) : mensagens.at(-1);
    return ultima && ultima.numero > this.lidaAte() ? ultima.numero : null;
  });

  private readonly corpo = viewChild.required<ElementRef<HTMLElement>>('corpo');

  constructor() {
    toObservable(this.aberta)
      .pipe(
        switchMap((id) => (id ? this.acompanhar(id) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
    toObservable(this.aMarcar)
      .pipe(
        switchMap((ate) => (ate ? this.marcarComoLida(ate) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  protected readonly enviar = async (texto: string): Promise<void> => {
    await firstValueFrom(this.servico.enviar(this.id(), texto));
    this.enviada.next();
  };

  protected tentarDeNovo(): void {
    this.consulta.reload();
    // O botão some. Sem isto, quem usa teclado perde o foco.
    this.corpo().nativeElement.focus();
  }

  protected async verAnteriores(): Promise<void> {
    if (this.anteriores() === 'buscando') return;
    this.anteriores.set('buscando');
    const id = this.id();
    try {
      const mais = await firstValueFrom(
        this.servico.listarAnteriores(id, this.mensagens()[0].numero),
      );
      if (id !== this.id()) return;
      this.mensagens.update((atuais) => [...mais, ...atuais]);
      this.anteriores.set('paradas');
    } catch {
      if (id === this.id()) this.anteriores.set('falharam');
    }
  }

  /** Uma consulta por vez, que recomeça na hora depois de um envio. */
  private acompanhar(id: string): Observable<unknown> {
    return this.enviada.pipe(
      map(() => 0),
      startWith(INTERVALO_EM_MS),
      switchMap((primeira) =>
        aCada(INTERVALO_EM_MS, this.documento, primeira).pipe(
          exhaustMap(() => this.buscarNovas(id)),
        ),
      ),
    );
  }

  /**
   * O único caminho para uma mensagem entrar no fim da tela, inclusive as da própria pessoa. Assim uma da
   * outra, gravada um instante antes, não é pulada nem sai de ordem.
   */
  private buscarNovas(id: string): Observable<unknown> {
    const novas = defer(() =>
      this.servico.verificarNovas(id, this.mensagens().at(-1)!.numero),
    ).pipe(tap((chegaram) => this.mensagens.update((atuais) => [...atuais, ...chegaram])));
    return novas.pipe(
      expand((chegaram) => (chegaram.length === MENSAGENS_POR_CONSULTA ? novas : EMPTY)),
      // A falha não aparece: a próxima vez busca as mesmas.
      catchError(() => EMPTY),
    );
  }

  private marcarComoLida(ate: number): Observable<unknown> {
    return this.servico.marcarComoLida(this.id(), ate).pipe(
      retry({
        delay: () => aCada(INTERVALO_EM_MS, this.documento, INTERVALO_EM_MS).pipe(take(1)),
      }),
      tap((naoLidas) => {
        this.lidaAte.set(ate);
        this.contagens.atualizarAposLeitura({ mensagensNaoLidas: naoLidas });
      }),
    );
  }
}
