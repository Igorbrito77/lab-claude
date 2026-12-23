import { gql } from 'apollo-angular';
import { Imovel, SituacaoImovel } from './imovel.model';

export const CAMPOS_DO_IMOVEL = gql`
  fragment CamposDoImovel on Imovel {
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
    quartos
    areaM2
    descricao
    ativo
  }
`;

export const IMOVEIS = gql<{ imoveis: Imovel[] }, { situacao: SituacaoImovel }>`
  query Imoveis($situacao: SituacaoImovel!) {
    imoveis(situacao: $situacao) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const IMOVEL_POR_ID = gql<{ imovel: Imovel }, { id: string }>`
  query ImovelPorId($id: ID!) {
    imovel(id: $id) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;
