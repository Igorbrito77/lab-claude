import { gql } from 'apollo-angular';
import { Imovel } from './imovel.model';
import { CAMPOS_DO_IMOVEL } from './imoveis.query';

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
