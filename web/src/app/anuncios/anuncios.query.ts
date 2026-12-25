import { gql } from 'apollo-angular';
import { Anuncio, AnuncioAberto } from '../imoveis/imovel.model';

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

export const ANUNCIOS = gql<{ anuncios: Anuncio[] }, Record<string, never>>`
  query Anuncios {
    anuncios {
      ...CamposDoAnuncio
    }
  }
  ${CAMPOS_DO_ANUNCIO}
`;

export const ANUNCIO = gql<{ anuncio: AnuncioAberto }, { id: string }>`
  query AnuncioPorId($id: ID!) {
    anuncio(id: $id) {
      ...CamposDoAnuncio
      logradouro
      numero
      meu
    }
  }
  ${CAMPOS_DO_ANUNCIO}
`;
