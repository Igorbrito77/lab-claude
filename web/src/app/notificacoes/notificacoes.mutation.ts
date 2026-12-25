import { gql } from 'apollo-angular';

/** Devolve quantas continuam não lidas. */
export const MARCAR_COMO_LIDAS = gql<{ marcarNotificacoesComoLidas: number }, { ids: string[] }>`
  mutation MarcarNotificacoesComoLidas($ids: [ID!]!) {
    marcarNotificacoesComoLidas(ids: $ids)
  }
`;
