import { gql } from 'apollo-angular';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { Pagina } from '../comum/paginacao/pagina';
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

export const ANUNCIOS = gql<{ anuncios: Pagina<Anuncio> }, { filtros: Filtros; pagina: number }>`
  query Anuncios($filtros: FiltrosImovelInput, $pagina: Int!) {
    anuncios(filtros: $filtros, pagina: $pagina) {
      itens {
        ...CamposDoAnuncio
      }
      total
      pagina
      paginas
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
