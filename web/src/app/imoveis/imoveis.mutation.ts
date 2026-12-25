import { gql } from 'apollo-angular';
import { DadosImovel, Imovel } from './imovel.model';
import { CAMPOS_DO_IMOVEL } from './imoveis.query';

export const CADASTRAR_IMOVEL = gql<{ cadastrarImovel: Imovel }, { dados: DadosImovel }>`
  mutation CadastrarImovel($dados: DadosImovelInput!) {
    cadastrarImovel(dados: $dados) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const EDITAR_IMOVEL = gql<{ editarImovel: Imovel }, { id: string; dados: DadosImovel }>`
  mutation EditarImovel($id: ID!, $dados: DadosImovelInput!) {
    editarImovel(id: $id, dados: $dados) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const INATIVAR_IMOVEL = gql<{ inativarImovel: Imovel }, { id: string }>`
  mutation InativarImovel($id: ID!) {
    inativarImovel(id: $id) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const REATIVAR_IMOVEL = gql<{ reativarImovel: Imovel }, { id: string }>`
  mutation ReativarImovel($id: ID!) {
    reativarImovel(id: $id) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;
