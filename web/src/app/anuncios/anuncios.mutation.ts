import { gql } from 'apollo-angular';

export interface DadosInteresse {
  nome: string;
  telefone: string;
  email: string;
  mensagem: string | null;
}

export const REGISTRAR_INTERESSE = gql<
  { registrarInteresse: boolean },
  { imovelId: string; dados: DadosInteresse }
>`
  mutation RegistrarInteresse($imovelId: ID!, $dados: DadosInteresseInput!) {
    registrarInteresse(imovelId: $imovelId, dados: $dados)
  }
`;
