import { gql } from 'apollo-angular';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { Anuncio, AnuncioAberto, Municipio } from '../imoveis/imovel.model';

const CAMPOS_DO_ANUNCIO = gql`
  fragment CamposDoAnuncio on Anuncio {
    id
    tipo
    bairro
    cidade
    uf
    valorAluguel
    quartos
    areaM2
    descricao
    fotos {
      id
      url
    }
  }
`;

export const ANUNCIOS = gql<{ anuncios: Anuncio[] }, { filtros: Filtros }>`
  query Anuncios($filtros: FiltrosImovelInput) {
    anuncios(filtros: $filtros) {
      ...CamposDoAnuncio
    }
  }
  ${CAMPOS_DO_ANUNCIO}
`;

export const MUNICIPIOS_ANUNCIADOS = gql<
  { municipiosAnunciados: Municipio[] },
  Record<string, never>
>`
  query MunicipiosAnunciados {
    municipiosAnunciados {
      cidade
      uf
      bairros
    }
  }
`;

export const ANUNCIO = gql<{ anuncio: AnuncioAberto }, { id: string }>`
  query AnuncioPorId($id: ID!) {
    anuncio(id: $id) {
      ...CamposDoAnuncio
      logradouro
      numero
      meu
      proprietario {
        nome
        telefone
        apresentacao
        foto {
          id
          url
        }
        anunciaDesde
        imoveisAtivos
      }
    }
  }
  ${CAMPOS_DO_ANUNCIO}
`;
