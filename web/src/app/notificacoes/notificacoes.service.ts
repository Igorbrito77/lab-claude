import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable, tap } from 'rxjs';
import { ContagensService } from '../contagens/contagens.service';
import { MARCAR_COMO_LIDAS } from './notificacoes.mutation';
import { Notificacao, NOTIFICACOES } from './notificacoes.query';

/** Notificações do proprietário logado. Quem pergunta se há novas é o `ContagensService`. */
@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly apollo = inject(Apollo);
  private readonly contagens = inject(ContagensService);

  readonly naoLidas = this.contagens.notificacoes;

  /** As mais recentes, lidas ou não. Consultar não marca nada como lido. */
  listar(): Observable<Notificacao[]> {
    return this.apollo.query({ query: NOTIFICACOES, fetchPolicy: 'network-only' }).pipe(
      tap(({ data }) =>
        this.contagens.atualizar({ notificacoesNaoLidas: data!.notificacoesNaoLidas }),
      ),
      map(({ data }) => data!.notificacoes),
    );
  }

  /** Se falhar, elas continuam não lidas, e a próxima abertura dos candidatos tenta de novo. */
  marcarComoLidas(ids: string[]): void {
    this.apollo.mutate({ mutation: MARCAR_COMO_LIDAS, variables: { ids } }).subscribe({
      next: ({ data }) =>
        this.contagens.atualizarAposLeitura({
          notificacoesNaoLidas: data!.marcarNotificacoesComoLidas,
        }),
      error: () => undefined,
    });
  }
}
