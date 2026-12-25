import { gql } from 'apollo-angular';
import { TipoImovel } from '../imoveis/imovel.model';

export interface Notificacao {
  /** O mesmo id do candidato. */
  id: string;
  imovelId: string;
  /** Do candidato. */
  nome: string;
  tipo: TipoImovel;
  bairro: string;
  /** Data e hora em ISO 8601. */
  criadaEm: string;
  lida: boolean;
}

export interface RespostaNotificacoes {
  notificacoes: Notificacao[];
  notificacoesNaoLidas: number;
}

/** A lista vem junto com o número, para os dois não discordarem ao abrir. */
export const NOTIFICACOES = gql<RespostaNotificacoes, Record<string, never>>`
  query Notificacoes {
    notificacoes {
      id
      imovelId
      nome
      tipo
      bairro
      criadaEm
      lida
    }
    notificacoesNaoLidas
  }
`;

export const NOTIFICACOES_NAO_LIDAS = gql<{ notificacoesNaoLidas: number }, Record<string, never>>`
  query NotificacoesNaoLidas {
    notificacoesNaoLidas
  }
`;
