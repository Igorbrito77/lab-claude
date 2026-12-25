import { gql } from 'apollo-angular';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { Imovel, Municipio, SituacaoImovel } from './imovel.model';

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

export const MEUS_IMOVEIS = gql<
  { meusImoveis: Imovel[] },
  { situacao: SituacaoImovel; filtros: Filtros }
>`
  query MeusImoveis($situacao: SituacaoImovel!, $filtros: FiltrosImovelInput) {
    meusImoveis(situacao: $situacao, filtros: $filtros) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;

export const MEUS_MUNICIPIOS = gql<{ meusMunicipios: Municipio[] }, { situacao: SituacaoImovel }>`
  query MeusMunicipios($situacao: SituacaoImovel!) {
    meusMunicipios(situacao: $situacao) {
      cidade
      uf
      bairros
    }
  }
`;

export const MEU_IMOVEL = gql<{ meuImovel: Imovel }, { id: string }>`
  query MeuImovel($id: ID!) {
    meuImovel(id: $id) {
      ...CamposDoImovel
    }
  }
  ${CAMPOS_DO_IMOVEL}
`;
