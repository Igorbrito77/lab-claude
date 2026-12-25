import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CHAVE_DO_MAPA } from './google-maps';
import { PAULISTA_1000, RESULTADOS } from './google.exemplo';
import { EnderecoDoMapa, LocalizacaoService, Resultado } from './localizacao.service';

describe('LocalizacaoService', () => {
  let http: HttpTestingController;
  let servico: LocalizacaoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CHAVE_DO_MAPA, useValue: 'chave-de-teste' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    servico = TestBed.inject(LocalizacaoService);
  });

  afterEach(() => http.verify());

  const proximoPedido = () => http.expectOne(({ url }) => url.includes('geocode.googleapis.com'));

  /** Localiza respondendo a cada busca, na ordem. Falha se houver busca a mais ou a menos. */
  async function localizar(endereco: EnderecoDoMapa, ...respostas: (Resultado | null)[]) {
    const lugar = firstValueFrom(servico.localizar(endereco));
    const pedidos = respostas.map((resposta) => {
      const pedido = proximoPedido();
      pedido.flush(resposta ? { results: [resposta] } : {});
      return pedido.request.params;
    });
    return { lugar: await lugar, pedidos };
  }

  const EM_CAMPINAS = { ...PAULISTA_1000, bairro: 'Centro', cidade: 'Campinas' };

  it('acha o número, e não repete um pedido já feito', async () => {
    const { lugar } = await localizar(PAULISTA_1000, RESULTADOS.paulista1000);

    expect(lugar).toMatchObject({
      exato: true,
      posicao: { lat: -23.5646946, lng: -46.6517849 },
    });
    expect((await localizar(PAULISTA_1000)).lugar).toEqual(lugar);
  });

  it('CA19: manda só o endereço, com os campos separados', () => {
    // Ainda que receba mais dados, só o endereço sai.
    const imovel = { ...PAULISTA_1000, cep: '01310100', complemento: 'Apto 2', valorAluguel: '9' };
    servico.localizar(imovel).subscribe();
    const { request } = proximoPedido();

    expect(request.method).toBe('GET');
    expect(request.body).toBeNull();
    expect(
      Object.fromEntries(request.params.keys().map((n) => [n, request.params.get(n)])),
    ).toEqual({
      'address.addressLines': 'Avenida Paulista, 1000',
      'address.sublocality': 'Bela Vista',
      'address.locality': 'São Paulo',
      'address.administrativeArea': 'SP',
      'address.postalCode': '01310100',
      'address.regionCode': 'BR',
      languageCode: 'pt-BR',
      regionCode: 'BR',
    });
  });

  it('CA13: só a rua achada fica aproximada, na área da rua', async () => {
    const { lugar } = await localizar(
      {
        logradouro: 'R. Barata Ribeiro',
        numero: '99999',
        bairro: 'Copacabana',
        cidade: 'Rio de Janeiro',
        uf: 'RJ',
      },
      RESULTADOS.barataRibeiro,
    );

    expect(lugar!.exato).toBe(false);
    expect(lugar!.area.north).toBeCloseTo(-22.9575);
    expect(lugar!.area.west).toBeCloseTo(-43.1967);
  });

  it('número diferente do informado não ganha marcador', async () => {
    const { lugar } = await localizar(
      { ...PAULISTA_1000, numero: '1001' },
      RESULTADOS.paulista1000,
    );

    expect(lugar!.exato).toBe(false);
  });

  it('CA13: outra rua no lugar vira o bairro informado', async () => {
    const { lugar, pedidos } = await localizar(
      EM_CAMPINAS,
      RESULTADOS.nazarePaulista,
      RESULTADOS.centroDeCampinas,
    );

    expect(lugar).toMatchObject({ exato: false, posicao: { lat: -22.9035 } });
    expect(pedidos[1].has('address.addressLines')).toBe(false);
    expect(pedidos[1].get('address.sublocality')).toBe('Centro');
  });

  it('RN12: uma loja no lugar do bairro vira a cidade', async () => {
    const { lugar, pedidos } = await localizar(
      { ...EM_CAMPINAS, bairro: 'Bairro Inventado' },
      RESULTADOS.nazarePaulista,
      RESULTADOS.loja,
      RESULTADOS.campinas,
    );

    expect(lugar).toMatchObject({ exato: false, posicao: { lat: -22.9056 } });
    expect(pedidos[2].has('address.sublocality')).toBe(false);
  });

  it('CA13: local em outra cidade não vale, nem com a mesma rua', async () => {
    const { lugar } = await localizar(EM_CAMPINAS, RESULTADOS.paulista1000);
    expect(lugar).toBeNull();

    // Mesmo nome de cidade, em outro estado.
    const outroEstado = { ...PAULISTA_1000, uf: 'RJ' };
    expect((await localizar(outroEstado, RESULTADOS.paulista1000)).lugar).toBeNull();
  });

  it('RN13: nada achado devolve null', async () => {
    expect((await localizar(PAULISTA_1000, null)).lugar).toBeNull();
  });

  it('CA17: rua e bairro que o Google não conhece viram a cidade', async () => {
    const { lugar } = await localizar(
      {
        logradouro: 'Estrada do Exemplo',
        numero: 'S/N',
        bairro: 'Zona Rural',
        cidade: 'Abaeté',
        uf: 'MG',
      },
      RESULTADOS.abaete,
    );

    expect(lugar).toMatchObject({ exato: false, posicao: { lat: -19.157438 } });
  });

  it('sem rua, como no CEP da cidade inteira, procura só a cidade', async () => {
    const { lugar, pedidos } = await localizar(
      { logradouro: '', numero: '10', bairro: '', cidade: 'Abaeté', uf: 'MG' },
      RESULTADOS.abaete,
    );

    expect(lugar!.exato).toBe(false);
    expect(pedidos[0].has('address.addressLines')).toBe(false);
  });
});
