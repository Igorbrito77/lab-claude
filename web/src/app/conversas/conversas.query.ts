import { gql } from 'apollo-angular';
import { Pagina } from '../comum/paginacao/pagina';
import { Foto } from '../imoveis/imovel.model';

/** A outra pessoa. A API não informa o e-mail nem o telefone dela. */
export interface Participante {
  nome: string;
  foto: Foto | null;
}

/** De quem a pessoa abre a conversa: quem anuncia um imóvel ou quem pediu para alugar um dela. */
export type Com = 'proprietario' | 'candidato';

/** A conversa com uma pessoa, que pode ainda não ter começado. */
export interface InicioDeConversa {
  conversaId: string | null;
  outro: Participante;
}

/** Uma conversa na lista. */
export interface Conversa {
  id: string;
  outro: Participante;
  ultimaMensagem: {
    /** O começo do texto. */
    trecho: string;
    criadaEm: string;
    minha: boolean;
  };
  naoLidas: number;
}

export interface Mensagem {
  /** Posição na conversa: 1, 2, 3. */
  numero: number;
  texto: string;
  /** Data e hora em ISO 8601. */
  criadaEm: string;
  minha: boolean;
}

/** Quantas mensagens a API devolve por vez. */
export const MENSAGENS_POR_CONSULTA = 30;

const CAMPOS_DO_PARTICIPANTE = gql`
  fragment CamposDoParticipante on Participante {
    nome
    foto {
      id
      url
    }
  }
`;

const CAMPOS_DA_MENSAGEM = gql`
  fragment CamposDaMensagem on Mensagem {
    numero
    texto
    criadaEm
    minha
  }
`;

export const CONVERSAS = gql<{ conversas: Pagina<Conversa> }, { pagina: number }>`
  query Conversas($pagina: Int!) {
    conversas(pagina: $pagina) {
      itens {
        id
        outro {
          ...CamposDoParticipante
        }
        ultimaMensagem {
          trecho
          criadaEm
          minha
        }
        naoLidas
      }
      total
      pagina
      paginas
    }
  }
  ${CAMPOS_DO_PARTICIPANTE}
`;

export const CONVERSA = gql<
  { conversa: Pick<Conversa, 'id' | 'outro'>; mensagens: Mensagem[] },
  { id: string }
>`
  query ConversaPorId($id: ID!) {
    conversa(id: $id) {
      id
      outro {
        ...CamposDoParticipante
      }
    }
    mensagens(conversaId: $id) {
      ...CamposDaMensagem
    }
  }
  ${CAMPOS_DO_PARTICIPANTE}
  ${CAMPOS_DA_MENSAGEM}
`;

/** Só um dos dois números: as anteriores a uma mensagem ou as que vieram depois dela. */
export const MENSAGENS = gql<
  { mensagens: Mensagem[] },
  { conversaId: string; antesDe?: number; depoisDe?: number }
>`
  query Mensagens($conversaId: ID!, $antesDe: Int, $depoisDe: Int) {
    mensagens(conversaId: $conversaId, antesDe: $antesDe, depoisDe: $depoisDe) {
      ...CamposDaMensagem
    }
  }
  ${CAMPOS_DA_MENSAGEM}
`;

/** O `id` é do imóvel ou do pedido do candidato. */
export const INICIO_DE_CONVERSA = {
  proprietario: gql<{ inicio: InicioDeConversa }, { id: string }>`
    query ConversaComProprietario($id: ID!) {
      inicio: conversaComProprietario(imovelId: $id) {
        conversaId
        outro {
          ...CamposDoParticipante
        }
      }
    }
    ${CAMPOS_DO_PARTICIPANTE}
  `,
  candidato: gql<{ inicio: InicioDeConversa }, { id: string }>`
    query ConversaComCandidato($id: ID!) {
      inicio: conversaComCandidato(candidatoId: $id) {
        conversaId
        outro {
          ...CamposDoParticipante
        }
      }
    }
    ${CAMPOS_DO_PARTICIPANTE}
  `,
} satisfies Record<Com, unknown>;
