import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Apollo } from 'apollo-angular';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  exhaustMap,
  map,
  Observable,
  startWith,
  Subject,
  switchMap,
  tap,
  timeout,
} from 'rxjs';
import { aCada } from '../comum/a-cada';
import { EM_SEGUNDO_PLANO } from '../sessao/sessao-encerrada';
import { SessaoService } from '../sessao/sessao.service';
import { Contagens, CONTAGENS } from './contagens.query';

/** Metade do prazo de 10 segundos (RN05 da 003 e RN18 da 009), para sobrar tempo de resposta. */
const INTERVALO_EM_MS = 5000;
const ESPERA_MAXIMA_EM_MS = 10_000;
const NENHUMA: Contagens = { notificacoesNaoLidas: 0, mensagensNaoLidas: 0 };

/**
 * Os números do cabeçalho. Enquanto houver login, pergunta pelos dois à API em um pedido só. Quem recebe um
 * número mais novo por outro caminho avisa aqui.
 */
@Injectable({ providedIn: 'root' })
export class ContagensService {
  private readonly apollo = inject(Apollo);
  private readonly pagina = inject(DOCUMENT);

  private readonly atuais = signal(NENHUMA);
  readonly notificacoes = computed(() => this.atuais().notificacoesNaoLidas);
  readonly mensagens = computed(() => this.atuais().mensagensNaoLidas);

  private readonly leitura = new Subject<void>();

  constructor() {
    toObservable(inject(SessaoService).proprietario)
      .pipe(
        map((proprietario) => proprietario?.id),
        distinctUntilChanged(),
        // Os números de uma conta não podem aparecer na outra.
        tap(() => this.atuais.set(NENHUMA)),
        switchMap((logado) => (logado ? this.verificar() : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe((contagens) => this.atuais.set(contagens));
  }

  /** Um número que veio junto com outra consulta. */
  atualizar(mudanca: Partial<Contagens>): void {
    this.atuais.update((atuais) => ({ ...atuais, ...mudanca }));
  }

  /** O número depois de marcar algo como lido. A resposta que estava no caminho traria o antigo. */
  atualizarAposLeitura(mudanca: Partial<Contagens>): void {
    this.atualizar(mudanca);
    this.leitura.next();
  }

  /** Uma consulta por vez, que recomeça a cada leitura. */
  private verificar(): Observable<Contagens> {
    return this.leitura.pipe(
      startWith(undefined),
      switchMap(() => aCada(INTERVALO_EM_MS, this.pagina).pipe(exhaustMap(() => this.consultar()))),
    );
  }

  /** A falha é ignorada: os últimos números continuam valendo até a próxima vez. */
  private consultar(): Observable<Contagens> {
    return this.apollo
      .query({
        query: CONTAGENS,
        fetchPolicy: 'network-only',
        // O Apollo juntaria a consulta nova a uma igual que ficou sem resposta.
        context: { ...EM_SEGUNDO_PLANO, queryDeduplication: false },
      })
      .pipe(
        // Sem o limite, um pedido sem resposta impediria os próximos.
        timeout(ESPERA_MAXIMA_EM_MS),
        map(({ data }) => data!),
        catchError(() => EMPTY),
      );
  }
}
