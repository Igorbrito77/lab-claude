import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of, switchMap, tap, timeout } from 'rxjs';
import { mesmoNome } from './comparar-nomes';
import { Area, CHAVE_DO_MAPA, Posicao } from './google-maps';

const GEOCODING = 'https://geocode.googleapis.com/v4/geocode/address';
const ESPERA_MAXIMA_EM_MS = 5000;

export interface EnderecoDoMapa {
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  /** Só no cadastro. O mapa público não o usa (RN17 da spec 004). */
  cep?: string;
}

export interface Lugar {
  /** Achou o número na rua. Se não, é a rua, o bairro ou a cidade. */
  exato: boolean;
  posicao: Posicao;
  area: Area;
}

interface Coordenadas {
  latitude: number;
  longitude: number;
}

/** O que o Google devolve, só com os campos pedidos. */
export interface Resultado {
  location: Coordenadas;
  viewport: { low: Coordenadas; high: Coordenadas };
  types: string[];
  addressComponents: { longText: string; shortText: string; types: string[] }[];
}

const REGIOES = [
  'sublocality',
  'neighborhood',
  'postal_code',
  'locality',
  'administrative_area_level_2',
];

/**
 * Acha um endereço no mapa. O Google pode trocar uma rua que não conhece por outra, ou um bairro por uma
 * loja, então o que ele devolve é conferido antes de valer.
 */
@Injectable({ providedIn: 'root' })
export class LocalizacaoService {
  private readonly http = inject(HttpClient);
  private readonly chave = inject(CHAVE_DO_MAPA);
  /** Só na memória: as coordenadas do Google não podem ser guardadas. */
  private readonly buscados = new Map<string, Resultado | null>();

  /** Devolve null se não achar nada na cidade informada. */
  localizar(endereco: EnderecoDoMapa): Observable<Lugar | null> {
    if (!endereco.logradouro) return this.localizarBairroOuCidade(endereco);
    return this.buscar(endereco).pipe(
      switchMap((resultado) => {
        if (!resultado || !ficaNaCidade(resultado, endereco)) return of(null);
        if (ficaNaRua(resultado, endereco)) {
          return of(paraLugar(resultado, temNumero(resultado, endereco)));
        }
        return ehRegiao(resultado)
          ? of(paraLugar(resultado))
          : this.localizarBairroOuCidade(endereco);
      }),
    );
  }

  private localizarBairroOuCidade({
    bairro,
    cidade,
    uf,
  }: EnderecoDoMapa): Observable<Lugar | null> {
    const daCidade = this.localizarRegiao({ cidade, uf });
    if (!bairro) return daCidade;
    return this.localizarRegiao({ bairro, cidade, uf }).pipe(
      switchMap((lugar) => (lugar ? of(lugar) : daCidade)),
    );
  }

  private localizarRegiao(
    regiao: Pick<EnderecoDoMapa, 'cidade' | 'uf'> & { bairro?: string },
  ): Observable<Lugar | null> {
    return this.buscar(regiao).pipe(
      map((resultado) =>
        resultado && ficaNaCidade(resultado, regiao) && ehRegiao(resultado)
          ? paraLugar(resultado)
          : null,
      ),
    );
  }

  /** Os campos vão separados: em um texto só, o Google troca mais uma rua por outra. */
  private buscar({
    logradouro,
    numero,
    bairro,
    cidade,
    uf,
    cep,
  }: Partial<EnderecoDoMapa>): Observable<Resultado | null> {
    const campos = {
      'address.addressLines': [logradouro, numero].filter(Boolean).join(', '),
      'address.sublocality': bairro,
      'address.locality': cidade,
      'address.administrativeArea': uf,
      'address.postalCode': cep,
      'address.regionCode': 'BR',
      languageCode: 'pt-BR',
      regionCode: 'BR',
    };
    let params = new HttpParams();
    for (const [nome, valor] of Object.entries(campos)) {
      if (valor) params = params.set(nome, valor);
    }

    const pedido = params.toString();
    const buscado = this.buscados.get(pedido);
    if (buscado !== undefined) return of(buscado);
    const headers = {
      'X-Goog-Api-Key': this.chave,
      'X-Goog-FieldMask':
        'results.location,results.viewport,results.types,results.addressComponents',
    };
    return this.http.get<{ results?: Resultado[] }>(GEOCODING, { params, headers }).pipe(
      timeout(ESPERA_MAXIMA_EM_MS),
      map(({ results }) => results?.[0] ?? null),
      tap((resultado) => this.buscados.set(pedido, resultado)),
    );
  }
}

const componente = ({ addressComponents }: Resultado, tipo: string) =>
  addressComponents.find(({ types }) => types.includes(tipo));

function ficaNaCidade(
  resultado: Resultado,
  { cidade, uf }: Pick<EnderecoDoMapa, 'cidade' | 'uf'>,
): boolean {
  return (
    componente(resultado, 'administrative_area_level_1')?.shortText === uf &&
    ['administrative_area_level_2', 'locality'].some((tipo) =>
      mesmoNome(componente(resultado, tipo)?.longText ?? '', cidade),
    )
  );
}

function ficaNaRua(resultado: Resultado, { logradouro }: EnderecoDoMapa): boolean {
  const rua = componente(resultado, 'route');
  return !!rua && [rua.longText, rua.shortText].some((nome) => mesmoNome(nome, logradouro));
}

function temNumero(resultado: Resultado, { numero }: EnderecoDoMapa): boolean {
  const achado = componente(resultado, 'street_number');
  return !!achado && mesmoNome(achado.longText, numero);
}

const ehRegiao = (resultado: Resultado) =>
  !componente(resultado, 'route') && resultado.types.some((tipo) => REGIOES.includes(tipo));

const paraLugar = ({ location, viewport: { low, high } }: Resultado, exato = false): Lugar => ({
  exato,
  posicao: { lat: location.latitude, lng: location.longitude },
  area: { south: low.latitude, west: low.longitude, north: high.latitude, east: high.longitude },
});
