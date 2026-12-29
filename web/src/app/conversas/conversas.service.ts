import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable, timeout } from 'rxjs';
import { Pagina } from '../comum/paginacao/pagina';
import { EM_SEGUNDO_PLANO } from '../sessao/sessao-encerrada';
import { ENVIAR_MENSAGEM, INICIAR_CONVERSA, MARCAR_CONVERSA_COMO_LIDA } from './conversas.mutation';
import {
  Com,
  Conversa,
  CONVERSA,
  CONVERSAS,
  INICIO_DE_CONVERSA,
  InicioDeConversa,
  Mensagem,
  MENSAGENS,
} from './conversas.query';

/** Sem o limite, uma verificação sem resposta impediria as próximas. */
const ESPERA_MAXIMA_EM_MS = 10_000;

/** Sozinha, a tela não leva ninguém ao login. O Apollo juntaria a consulta a uma igual sem resposta. */
const VERIFICACAO = { ...EM_SEGUNDO_PLANO, queryDeduplication: false };

export interface ConversaAberta extends Pick<Conversa, 'id' | 'outro'> {
  /** As mais novas, da mais antiga à mais nova. */
  mensagens: Mensagem[];
}

/**
 * Conversas da pessoa logada. Nada passa pelo cache do Apollo: quem guarda as mensagens é a tela aberta, e
 * cada verificação deixaria nele mais uma entrada.
 */
@Injectable({ providedIn: 'root' })
export class ConversasService {
  private readonly apollo = inject(Apollo);

  listar(pagina: number): Observable<Pagina<Conversa>> {
    return this.apollo
      .query({ query: CONVERSAS, variables: { pagina }, fetchPolicy: 'no-cache' })
      .pipe(map(({ data }) => data!.conversas));
  }

  /** A mesma lista, quando quem a pede é a própria tela. */
  verificarLista(pagina: number): Observable<Pagina<Conversa>> {
    return this.apollo
      .query({
        query: CONVERSAS,
        variables: { pagina },
        fetchPolicy: 'no-cache',
        context: VERIFICACAO,
      })
      .pipe(
        timeout(ESPERA_MAXIMA_EM_MS),
        map(({ data }) => data!.conversas),
      );
  }

  abrir(id: string): Observable<ConversaAberta> {
    return this.apollo
      .query({ query: CONVERSA, variables: { id }, fetchPolicy: 'no-cache' })
      .pipe(map(({ data }) => ({ ...data!.conversa, mensagens: data!.mensagens })));
  }

  /** A conversa com quem anuncia o imóvel ou com quem fez o pedido deste id, que talvez não tenha começado. */
  procurar(com: Com, id: string): Observable<InicioDeConversa> {
    return this.apollo
      .query({ query: INICIO_DE_CONVERSA[com], variables: { id }, fetchPolicy: 'no-cache' })
      .pipe(map(({ data }) => data!.inicio));
  }

  /** É a pessoa quem pede, mas ir ao login apagaria o que ela está escrevendo (RN30 da spec 009). */
  listarAnteriores(conversaId: string, antesDe: number): Observable<Mensagem[]> {
    return this.apollo
      .query({
        query: MENSAGENS,
        variables: { conversaId, antesDe },
        fetchPolicy: 'no-cache',
        context: EM_SEGUNDO_PLANO,
      })
      .pipe(map(({ data }) => data!.mensagens));
  }

  /** As que chegaram depois da última mostrada. Quem pede é a própria tela. */
  verificarNovas(conversaId: string, depoisDe: number): Observable<Mensagem[]> {
    return this.apollo
      .query({
        query: MENSAGENS,
        variables: { conversaId, depoisDe },
        fetchPolicy: 'no-cache',
        context: VERIFICACAO,
      })
      .pipe(
        timeout(ESPERA_MAXIMA_EM_MS),
        map(({ data }) => data!.mensagens),
      );
  }

  /** Devolve quantas mensagens continuam não lidas em todas as conversas. */
  marcarComoLida(conversaId: string, ate: number): Observable<number> {
    return this.apollo
      .mutate({
        mutation: MARCAR_CONVERSA_COMO_LIDA,
        variables: { conversaId, ate },
        context: VERIFICACAO,
      })
      .pipe(
        timeout(ESPERA_MAXIMA_EM_MS),
        map(({ data }) => data!.marcarConversaComoLida),
      );
  }

  /** Envia a primeira mensagem e devolve o id da conversa. */
  iniciar(com: Com, id: string, texto: string): Observable<string> {
    return this.apollo
      .mutate({ mutation: INICIAR_CONVERSA[com], variables: { id, dados: { texto } } })
      .pipe(map(({ data }) => data!.iniciada));
  }

  enviar(conversaId: string, texto: string): Observable<unknown> {
    return this.apollo.mutate({
      mutation: ENVIAR_MENSAGEM,
      variables: { conversaId, dados: { texto } },
    });
  }
}
