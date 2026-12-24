import { gql } from 'apollo-angular';
import { Imovel } from '../imovel.model';
import { CAMPOS_DO_IMOVEL } from '../imoveis.query';

export interface Candidato {
  id: string;
  nome: string;
  /** Só dígitos, com DDD. */
  telefone: string;
  email: string;
  mensagem: string | null;
  /** Data e hora em ISO 8601. */
  criadoEm: string;
}

export interface RespostaCandidatos {
  meuImovel: Imovel;
  candidatos: Candidato[];
}

export const CANDIDATOS = gql<RespostaCandidatos, { imovelId: string }>`
  query Candidatos($imovelId: ID!) {
    meuImovel(id: $imovelId) {
      ...CamposDoImovel
    }
    candidatos(imovelId: $imovelId) {
      id
      nome
      telefone
      email
      mensagem
      criadoEm
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;
