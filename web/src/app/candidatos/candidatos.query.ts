import { gql } from 'apollo-angular';
import { Imovel } from '../imoveis/imovel.model';

/** O que a tela mostra do imóvel que alguém quer alugar. */
export type ImovelDoCandidato = Omit<Imovel, 'quartos' | 'areaM2' | 'descricao'>;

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
  /** Se o proprietário já o tinha visto quando a lista foi carregada. */
  lido: boolean;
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

export const CANDIDATOS = gql<{ candidatos: Candidato[] }, Record<string, never>>`
  query Candidatos {
    candidatos {
      id
      nome
      telefone
      email
      mensagem
      criadoEm
      lido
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
  }
`;
