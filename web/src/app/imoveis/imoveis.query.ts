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
    fotos {
      id
      url
    }
  }
`;

export const MEUS_IMOVEIS = gql<{ meusImoveis: Imovel[] }, { situacao: SituacaoImovel }>`
  query MeusImoveis($situacao: SituacaoImovel!) {
    meusImoveis(situacao: $situacao) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const MEU_IMOVEL = gql<{ meuImovel: Imovel }, { id: string }>`
  query MeuImovel($id: ID!) {
    meuImovel(id: $id) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;
