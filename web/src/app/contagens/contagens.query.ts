import { gql } from 'apollo-angular';

export interface Contagens {
  /** Dos candidatos, no sino. */
  notificacoesNaoLidas: number;
  /** De todas as conversas, no ícone delas. */
  mensagensNaoLidas: number;
}

export const CONTAGENS = gql<Contagens, Record<string, never>>`
  query Contagens {
    notificacoesNaoLidas
    mensagensNaoLidas
  }
`;
