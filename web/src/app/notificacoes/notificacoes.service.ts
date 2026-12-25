import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Apollo } from 'apollo-angular';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  exhaustMap,
  filter,
  fromEvent,
  map,
  merge,
  Observable,
  startWith,
  Subject,
  switchMap,
  tap,
  timeout,
  timer,
} from 'rxjs';
import { EM_SEGUNDO_PLANO } from '../sessao/sessao-encerrada';
import { SessaoService } from '../sessao/sessao.service';
import { MARCAR_COMO_LIDAS } from './notificacoes.mutation';
import { Notificacao, NOTIFICACOES, NOTIFICACOES_NAO_LIDAS } from './notificacoes.query';

/** Metade do prazo de 10 segundos da RN05, para sobrar tempo de resposta. */
const INTERVALO_EM_MS = 5000;
const ESPERA_MAXIMA_EM_MS = 10_000;

/** Notificações do proprietário logado. Enquanto ele estiver logado, pergunta à API se há novas. */
@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly apollo = inject(Apollo);
  private readonly pagina = inject(DOCUMENT);

  private readonly contagem = signal(0);
  readonly naoLidas = this.contagem.asReadonly();

  private readonly leitura = new Subject<void>();
  private readonly pedido = new Subject<void>();
  /** Avisa a tela de candidatos, quando já está aberta, que a pessoa quer ver a lista atual. */
  readonly candidatosPedidos = this.pedido.asObservable();

  constructor() {
    toObservable(inject(SessaoService).proprietario)
      .pipe(
        map((proprietario) => proprietario?.id),
        distinctUntilChanged(),
        // O número de uma conta não pode aparecer na outra.
        tap(() => this.contagem.set(0)),
        switchMap((logado) => (logado ? this.verificar() : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe((quantas) => this.contagem.set(quantas));
  }

  /** As mais recentes, lidas ou não. Consultar não marca nada como lido. */
  listar(): Observable<Notificacao[]> {
    return this.apollo.query({ query: NOTIFICACOES, fetchPolicy: 'network-only' }).pipe(
      tap(({ data }) => this.contagem.set(data!.notificacoesNaoLidas)),
      map(({ data }) => data!.notificacoes),
    );
  }

  /** Se falhar, elas continuam não lidas, e a próxima abertura dos candidatos tenta de novo. */
  marcarComoLidas(ids: string[]): void {
    this.apollo.mutate({ mutation: MARCAR_COMO_LIDAS, variables: { ids } }).subscribe({
      next: ({ data }) => {
        this.contagem.set(data!.marcarNotificacoesComoLidas);
        this.leitura.next();
      },
      error: () => undefined,
    });
  }

  pedirCandidatosDeNovo(): void {
    this.pedido.next();
  }

  /** Uma consulta por vez. Com a aba escondida não pergunta, e ao voltar pergunta na hora. */
  private verificar(): Observable<number> {
    return this.leitura.pipe(
      startWith(undefined),
      // Recomeça a cada leitura: a resposta que estava no caminho traria o número antigo.
      switchMap(() =>
        merge(timer(0, INTERVALO_EM_MS), fromEvent(this.pagina, 'visibilitychange')).pipe(
          filter(() => !this.pagina.hidden),
          exhaustMap(() => this.contar()),
        ),
      ),
    );
  }

  /** A falha é ignorada: o último número continua valendo até a próxima vez (RN13). */
  private contar(): Observable<number> {
    return this.apollo
      .query({
        query: NOTIFICACOES_NAO_LIDAS,
        fetchPolicy: 'network-only',
        // O Apollo juntaria a consulta nova a uma igual que ficou sem resposta.
        context: { ...EM_SEGUNDO_PLANO, queryDeduplication: false },
      })
      .pipe(
        // Sem o limite, um pedido sem resposta impediria os próximos.
        timeout(ESPERA_MAXIMA_EM_MS),
        map(({ data }) => data!.notificacoesNaoLidas),
        catchError(() => EMPTY),
      );
  }
}
