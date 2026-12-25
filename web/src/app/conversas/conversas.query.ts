import { gql } from 'apollo-angular';
import { Pagina } from '../comum/paginacao/pagina';
import { Foto, TipoImovel } from '../imoveis/imovel.model';

/** A outra pessoa. A API não informa o e-mail nem o telefone dela. */
export interface Participante {
  nome: string;
  foto: Foto | null;
}

export interface ImovelDaConversa {
  id: string;
  tipo: TipoImovel;
  bairro: string;
  cidade: string;
  ativo: boolean;
  capa: Foto | null;
}

/** Com quem e sobre o que é a conversa. */
export interface Assunto {
  outro: Participante;
  imovel: ImovelDaConversa;
}

/** Uma conversa na lista. */
export interface Conversa extends Assunto {
  id: string;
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

const CAMPOS_DO_ASSUNTO = gql`
  fragment CamposDoAssunto on Conversa {
    id
    outro {
      nome
      foto {
        id
        url
      }
    }
    imovel {
      id
      tipo
      bairro
      cidade
      ativo
      capa {
        id
        url
      }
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
        ...CamposDoAssunto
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
  ${CAMPOS_DO_ASSUNTO}
`;

export const CONVERSA = gql<{ conversa: Assunto; mensagens: Mensagem[] }, { id: string }>`
  query ConversaPorId($id: ID!) {
    conversa(id: $id) {
      ...CamposDoAssunto
    }
    mensagens(conversaId: $id) {
      ...CamposDaMensagem
    }
  }
  ${CAMPOS_DO_ASSUNTO}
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

export const CONVERSA_SOBRE_IMOVEL = gql<
  { conversaSobreImovel: string | null },
  { imovelId: string }
>`
  query ConversaSobreImovel($imovelId: ID!) {
    conversaSobreImovel(imovelId: $imovelId)
  }
`;
