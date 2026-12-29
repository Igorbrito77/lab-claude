import { gql } from 'apollo-angular';
import { Pagina } from '../comum/paginacao/pagina';
import { Imovel } from '../imoveis/imovel.model';

/** O que a tela mostra do imóvel que alguém quer alugar. */
export type ImovelDoCandidato = Omit<Imovel, 'quartos' | 'areaM2' | 'descricao'>;

/** O bastante para reconhecer o imóvel em uma lista de opções. */
export type ImovelComCandidatos = Omit<ImovelDoCandidato, 'cep' | 'valorAluguel' | 'fotos'>;

/** Só com o que foi informado, como a API recebe em `FiltrosCandidatosInput`. */
export interface FiltrosDeCandidatos {
  imovelId?: string;
  soNovos?: true;
  /** Parte do nome ou do e-mail. */
  busca?: string;
}

/** Um pedido. A mesma pessoa tem um por imóvel que quer alugar. */
export interface Candidato {
  id: string;
  nome: string;
  /** Só dígitos, com DDD. */
  telefone: string;
  email: string;
  mensagem: string | null;
  /** Data e hora em ISO 8601. */
  criadoEm: string;
  /** Se o proprietário ainda não o tinha visto quando a visita começou. */
  novo: boolean;
  /** Se enviou o pedido com login. Sem conta, não há com quem abrir a conversa. */
  temConta: boolean;
  imovel: ImovelDoCandidato;
}

/** Só vem o imóvel que tem ao menos um. */
export interface QuantidadeDeCandidatos {
  imovelId: string;
  total: number;
  /** Os que o proprietário ainda não viu. */
  novos: number;
}

export const CANDIDATOS_POR_IMOVEL = gql<
  { candidatosPorImovel: QuantidadeDeCandidatos[] },
  Record<string, never>
>`
  query CandidatosPorImovel {
    candidatosPorImovel {
      imovelId
      total
      novos
    }
  }
`;

/** As opções do filtro por imóvel. */
export const IMOVEIS_COM_CANDIDATOS = gql<
  { imoveisComCandidatos: ImovelComCandidatos[] },
  Record<string, never>
>`
  query ImoveisComCandidatos {
    imoveisComCandidatos {
      id
      tipo
      logradouro
      numero
      complemento
      bairro
      cidade
      uf
      ativo
    }
  }
`;

export interface PaginaDeCandidatos extends Pagina<Candidato> {
  /** Vai de volta nas consultas seguintes, para os novos continuarem os mesmos. */
  visita: string;
}

export interface ConsultaDeCandidatos {
  filtros: FiltrosDeCandidatos;
  pagina: number;
  /** Vazia na primeira consulta de cada visita. */
  visita?: string;
  /** Id de um candidato, para vir a página em que ele está, no lugar de `pagina`. */
  pedido?: string;
}

export const CANDIDATOS = gql<{ candidatos: PaginaDeCandidatos }, ConsultaDeCandidatos>`
  query Candidatos(
    $filtros: FiltrosCandidatosInput
    $pagina: Int!
    $visita: DateTime
    $pedido: ID
  ) {
    candidatos(filtros: $filtros, pagina: $pagina, visita: $visita, pedido: $pedido) {
      itens {
        id
        nome
        telefone
        email
        mensagem
        criadoEm
        novo
        temConta
        imovel {
          id
          tipo
          cep
          logradouro
          numero
          complemento
          bairro
          cidade
          uf
          valorAluguel
          ativo
          fotos {
            id
            url
          }
        }
      }
      total
      pagina
      paginas
      visita
    }
  }
`;
