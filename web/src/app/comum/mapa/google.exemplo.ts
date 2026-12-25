import { signal } from '@angular/core';
import { Area, BibliotecasDoGoogle, GoogleMaps, MapaDoGoogle, Posicao } from './google-maps';
import { EnderecoDoMapa, Resultado } from './localizacao.service';

const componente = (types: string[], longText: string, shortText = longText) => ({
  types,
  longText,
  shortText,
});
const numero = (valor: string) => componente(['street_number'], valor);
const rua = (nome: string, curto: string) => componente(['route'], nome, curto);
const bairro = (nome: string) =>
  componente(['political', 'sublocality', 'sublocality_level_1'], nome);
const cidade = (nome: string, estado: string, uf: string) => [
  componente(['administrative_area_level_2', 'political'], nome),
  componente(['administrative_area_level_1', 'political'], estado, uf),
];

function resultado(
  types: string[],
  latitude: number,
  longitude: number,
  addressComponents: Resultado['addressComponents'],
): Resultado {
  return {
    types,
    location: { latitude, longitude },
    viewport: {
      low: { latitude: latitude - 0.01, longitude: longitude - 0.01 },
      high: { latitude: latitude + 0.01, longitude: longitude + 0.01 },
    },
    addressComponents,
  };
}

const BAIRRO = ['political', 'sublocality', 'sublocality_level_1'];

/** O que o Google devolveu em 25/12/2026, com a área em volta simplificada. */
export const RESULTADOS = {
  paulista1000: resultado(['premise', 'street_address'], -23.5646946, -46.6517849, [
    componente(['establishment', 'point_of_interest'], 'Uma loja no prédio'),
    numero('1000'),
    rua('Avenida Paulista', 'Av. Paulista'),
    bairro('Bela Vista'),
    ...cidade('São Paulo', 'São Paulo', 'SP'),
  ]),
  /** Para "Rua Barata Ribeiro, 99999": achou só a rua. */
  barataRibeiro: resultado(['route'], -22.9675, -43.1867, [
    rua('Rua Barata Ribeiro', 'R. Barata Ribeiro'),
    bairro('Copacabana'),
    ...cidade('Rio de Janeiro', 'Rio de Janeiro', 'RJ'),
  ]),
  /** Para "Avenida Paulista, 1000" em Campinas: devolveu outra rua, com número e tudo. */
  nazarePaulista: resultado(['street_address'], -22.8894, -47.0394, [
    numero('1000'),
    rua('Rua Nazaré Paulista', 'R. Nazaré Paulista'),
    bairro('Chácara da Barra'),
    ...cidade('Campinas', 'São Paulo', 'SP'),
  ]),
  /** Para um bairro que não existe em Campinas: devolveu uma loja. */
  loja: resultado(['establishment', 'point_of_interest', 'store'], -22.9041, -47.0573, [
    numero('937'),
    rua('Rua Irmã Serafina', 'R. Irmã Serafina'),
    bairro('Centro'),
    ...cidade('Campinas', 'São Paulo', 'SP'),
  ]),
  centroDeCampinas: resultado(BAIRRO, -22.9035, -47.0606, [
    bairro('Centro'),
    ...cidade('Campinas', 'São Paulo', 'SP'),
  ]),
  campinas: resultado(['locality', 'political'], -22.9056, -47.0608, [
    componente(['locality', 'political'], 'Campinas'),
    ...cidade('Campinas', 'São Paulo', 'SP'),
  ]),
  /** Para "Estrada do Exemplo, S/N", na Zona Rural: achou só a cidade. */
  abaete: resultado(['locality', 'political'], -19.157438, -45.4447859, [
    componente(['locality', 'political'], 'Abaeté'),
    ...cidade('Abaeté', 'Minas Gerais', 'MG'),
  ]),
};

/** O endereço da resposta `paulista1000`. */
export const PAULISTA_1000: EnderecoDoMapa = {
  logradouro: 'Avenida Paulista',
  numero: '1000',
  bairro: 'Bela Vista',
  cidade: 'São Paulo',
  uf: 'SP',
};

/** Substitui o `GoogleMaps` nos testes e guarda o que a tela mandou mostrar. */
export class GoogleMapsFalso implements Pick<GoogleMaps, 'disponivel' | 'carregar'> {
  readonly disponivel = signal(true);
  /** Um item por mapa aberto, porque cada um conta no limite diário. */
  readonly mapas: MapaFalso[] = [];
  readonly marcadores: { map: MapaDoGoogle | null; position: Posicao | null }[] = [];
  falha?: Error;

  async carregar(): Promise<BibliotecasDoGoogle> {
    if (this.falha) throw this.falha;
    const { mapas, marcadores } = this;
    return {
      Map: class extends MapaFalso {
        constructor() {
          super();
          mapas.push(this);
        }
      },
      AdvancedMarkerElement: class {
        map = null;
        position = null;
        constructor() {
          marcadores.push(this);
        }
      },
    };
  }

  /** Onde está o marcador, ou null se não houver. */
  marcador(): Posicao | null {
    const marcador = this.marcadores.at(-1);
    return marcador?.map ? marcador.position : null;
  }
}

class MapaFalso implements MapaDoGoogle {
  centro?: Posicao;
  area?: Area;
  desenhar = () => {};

  setCenter(centro: Posicao): void {
    this.centro = centro;
  }
  setZoom(): void {}
  fitBounds(area: Area): void {
    this.area = area;
  }
  addListener(_evento: 'tilesloaded', aoOcorrer: () => void): void {
    this.desenhar = aoOcorrer;
  }
}
