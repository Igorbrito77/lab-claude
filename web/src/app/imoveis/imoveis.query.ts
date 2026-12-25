import { gql } from 'apollo-angular';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { Pagina } from '../comum/paginacao/pagina';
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
  { meusImoveis: Pagina<Imovel> },
  { situacao: SituacaoImovel; filtros: Filtros; pagina: number }
>`
  query MeusImoveis($situacao: SituacaoImovel!, $filtros: FiltrosImovelInput, $pagina: Int!) {
    meusImoveis(situacao: $situacao, filtros: $filtros, pagina: $pagina) {
      itens {
        ...CamposDoImovel
      }
      total
      pagina
      paginas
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
