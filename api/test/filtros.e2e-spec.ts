import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import type { Municipio } from '../src/imovel/municipio.model.js';
import {
  criarDono,
  enviar,
  enviarFoto,
  limparBanco,
  recusa,
  subirApp,
  type Dono,
} from './apoio.js';

const ANUNCIOS = `query ($filtros: FiltrosImovelInput) {
  anuncios(filtros: $filtros) { itens { id cidade } }
}`;
const MEUS_IMOVEIS = `query ($situacao: SituacaoImovel, $filtros: FiltrosImovelInput) {
  meusImoveis(situacao: $situacao, filtros: $filtros) { itens { id cidade } }
}`;
const MUNICIPIOS = '{ municipiosAnunciados { cidade uf bairros } }';
const MEUS_MUNICIPIOS = `query ($situacao: SituacaoImovel) {
  meusMunicipios(situacao: $situacao) { cidade uf bairros }
}`;

/** Os 5 imóveis de exemplo da spec, do mais antigo ao mais recente. */
const EXEMPLOS = [
  {
    ...{ cidade: 'Abaeté', uf: 'MG', bairro: 'Zona Rural' },
    ...{ tipo: 'TERRENO', valorAluguel: '850.00' },
  },
  {
    ...{ cidade: 'Belo Horizonte', uf: 'MG', bairro: 'Centro' },
    ...{ tipo: 'SALA_COMERCIAL', valorAluguel: '2100.00' },
  },
  {
    ...{ cidade: 'Rio de Janeiro', uf: 'RJ', bairro: 'Copacabana' },
    ...{ tipo: 'APARTAMENTO', valorAluguel: '4350.50', quartos: 2 },
  },
  {
    ...{ cidade: 'São Paulo', uf: 'SP', bairro: 'Bela Vista' },
    ...{ tipo: 'APARTAMENTO', valorAluguel: '1980.00', quartos: 1 },
  },
  {
    ...{ cidade: 'Florianópolis', uf: 'SC', bairro: 'Campeche' },
    ...{ tipo: 'CASA', valorAluguel: '5600.00', quartos: 3 },
  },
];
const SP = { cidade: 'São Paulo', uf: 'SP' };
const RIO = { cidade: 'Rio de Janeiro', uf: 'RJ' };

describe('Filtros das listagens (e2e, spec 005)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;
  let ana: Dono;
  let beto: Dono;
  /** Só para cada imóvel ter um endereço diferente. */
  let numero = 0;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
    await limparBanco(app);
    ana = await criarDono(app, 'Ana');
    beto = await criarDono(app, 'Beto');
  });

  beforeEach(() => banco.query('TRUNCATE imovel, foto CASCADE'));

  afterAll(() => app?.close());

  async function cadastrar(mudanca: object = {}, dono = ana): Promise<string> {
    const dados = {
      ...{ tipo: 'APARTAMENTO', cep: '01000000', logradouro: 'Rua A' },
      ...{ numero: String(++numero), bairro: 'Centro', ...SP },
      ...{ valorAluguel: '1000.00', ...mudanca },
      fotos: [await enviarFoto(app, dono.cookie)],
    };
    const { data, errors } = await enviar<{ cadastrarImovel: { id: string } }>(
      app,
      `mutation ($dados: DadosImovelInput!) {
        cadastrarImovel(dados: $dados) { id }
      }`,
      { dados },
      dono.cookie,
    );
    expect(errors).toBeUndefined();
    return data!.cadastrarImovel.id;
  }

  async function cadastrarExemplos(): Promise<void> {
    for (const exemplo of EXEMPLOS) await cadastrar(exemplo);
  }

  const inativar = (id: string, dono = ana) =>
    enviar(
      app,
      'mutation ($id: ID!) { inativarImovel(id: $id) { id } }',
      { id },
      dono.cookie,
    );

  type Encontrado = { id: string; cidade: string };

  async function anuncios(filtros?: object | null): Promise<Encontrado[]> {
    const { data, errors } = await enviar<{
      anuncios: { itens: Encontrado[] };
    }>(app, ANUNCIOS, { filtros });
    expect(errors).toBeUndefined();
    return data!.anuncios.itens;
  }

  async function meusImoveis(
    dono: Dono,
    variaveis: object = {},
  ): Promise<Encontrado[]> {
    const { data, errors } = await enviar<{
      meusImoveis: { itens: Encontrado[] };
    }>(app, MEUS_IMOVEIS, variaveis, dono.cookie);
    expect(errors).toBeUndefined();
    return data!.meusImoveis.itens;
  }

  async function municipios(): Promise<Municipio[]> {
    const { data } = await enviar<{ municipiosAnunciados: Municipio[] }>(
      app,
      MUNICIPIOS,
    );
    return data!.municipiosAnunciados;
  }

  async function meusMunicipios(
    dono: Dono,
    situacao?: string,
  ): Promise<Municipio[]> {
    const { data } = await enviar<{ meusMunicipios: Municipio[] }>(
      app,
      MEUS_MUNICIPIOS,
      { situacao },
      dono.cookie,
    );
    return data!.meusMunicipios;
  }

  const cidades = (lista: { cidade: string }[]) =>
    lista.map(({ cidade }) => cidade);
  const ids = (lista: Encontrado[]) => lista.map(({ id }) => id);

  describe('com os imóveis de exemplo', () => {
    beforeEach(cadastrarExemplos);

    it.each([[undefined], [null], [{}]])(
      'RN01: %j traz todos, do mais recente ao mais antigo',
      async (filtros) => {
        const esperadas = cidades(EXEMPLOS).reverse();
        expect(cidades(await anuncios(filtros))).toEqual(esperadas);
        expect(cidades(await meusImoveis(ana, { filtros }))).toEqual(esperadas);
      },
    );

    it.each<[string, object, string[]]>([
      ['CA02', { tipo: 'APARTAMENTO' }, ['São Paulo', 'Rio de Janeiro']],
      ['CA02', { tipo: 'APARTAMENTO', quartosMinimo: 2 }, ['Rio de Janeiro']],
      ['CA06', { quartosMinimo: 2 }, ['Florianópolis', 'Rio de Janeiro']],
      // Os dois limites são exatamente o valor de um imóvel.
      [
        'CA07',
        { precoMinimo: '1980', precoMaximo: '4350.50' },
        ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte'],
      ],
      ['RN10', { precoMinimo: '4350.51' }, ['Florianópolis']],
      ['RN10', { precoMaximo: '850' }, ['Abaeté']],
      ['CA09', { tipo: 'TERRENO', quartosMinimo: 1 }, []],
      ['RN03', { ...RIO, tipo: 'CASA' }, []],
    ])('%s: %j nas duas listagens', async (_criterio, filtros, esperadas) => {
      expect(cidades(await anuncios(filtros))).toEqual(esperadas);
      expect(cidades(await meusImoveis(ana, { filtros }))).toEqual(esperadas);
    });

    it('RN04: lista os municípios em ordem alfabética, com acento no lugar certo', async () => {
      expect(cidades(await municipios())).toEqual([
        'Abaeté',
        'Belo Horizonte',
        'Florianópolis',
        'Rio de Janeiro',
        'São Paulo',
      ]);
    });

    it('CA08: recusa mínimo maior que o máximo nas duas listagens', async () => {
      const filtros = { precoMinimo: '2000', precoMaximo: '1000' };
      const publica = await enviar(app, ANUNCIOS, { filtros });
      const doDono = await enviar(app, MEUS_IMOVEIS, { filtros }, ana.cookie);

      for (const resposta of [publica, doDono]) {
        expect(recusa(resposta)).toMatchObject({
          codigo: 'DADOS_INVALIDOS',
          campos: [{ campo: 'precoMaximo' }],
        });
      }
    });
  });

  it.each([
    ['precoMinimo', { precoMinimo: 'abc' }],
    ['cidade', { cidade: 'Natal' }],
    ['bairro', { bairro: 'Centro' }],
  ])('RN11: recusa %s em %j, sem consultar', async (campo, filtros) => {
    for (const consulta of [ANUNCIOS, MEUS_IMOVEIS]) {
      const resposta = await enviar(app, consulta, { filtros }, ana.cookie);
      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo }],
      });
    }
  });

  describe('município e bairro', () => {
    it('CA03: lista os bairros do município e filtra pelos dois', async () => {
      const lapa = await cadastrar({ bairro: 'Lapa' });
      const bela = await cadastrar({ bairro: 'Bela Vista' });
      const rio = await cadastrar({ ...RIO, bairro: 'Lapa' });

      expect(await municipios()).toEqual([
        { ...RIO, bairros: ['Lapa'] },
        { ...SP, bairros: ['Bela Vista', 'Lapa'] },
      ]);
      expect(ids(await anuncios(SP))).toEqual([bela, lapa]);
      expect(ids(await anuncios({ ...SP, bairro: 'Lapa' }))).toEqual([lapa]);
      expect(ids(await anuncios(RIO))).toEqual([rio]);
    });

    it('CA04: separa cidades de mesmo nome pela UF', async () => {
      await cadastrar({ cidade: 'Bom Jesus', uf: 'RS' });
      const doPiaui = await cadastrar({ cidade: 'Bom Jesus', uf: 'PI' });

      expect((await municipios()).map(({ uf }) => uf)).toEqual(['PI', 'RS']);
      expect(ids(await anuncios({ cidade: 'Bom Jesus', uf: 'PI' }))).toEqual([
        doPiaui,
      ]);
    });

    it('CA05: grafias do mesmo lugar são uma opção só, que traz todos', async () => {
      const semAcento = await cadastrar({
        cidade: 'SAO PAULO',
        bairro: 'jardim  america',
      });
      const comAcento = await cadastrar({ bairro: 'Jardim América' });
      await cadastrar({ bairro: 'Jardim Europa' });

      // Vale a grafia do mais recente de cada lugar.
      expect(await municipios()).toEqual([
        { ...SP, bairros: ['Jardim América', 'Jardim Europa'] },
      ]);
      expect(ids(await anuncios({ ...SP, bairro: 'Jardim América' }))).toEqual([
        comAcento,
        semAcento,
      ]);
    });

    it('lugar sem imóvel devolve lista vazia, e não a lista inteira', async () => {
      await cadastrar();
      expect(await anuncios({ cidade: 'Natal', uf: 'RN' })).toEqual([]);
      expect(await anuncios({ ...SP, bairro: 'Lapa' })).toEqual([]);
    });
  });

  it('CA14: imóvel inativo não aparece no resultado nem nas opções', async () => {
    const ativo = await cadastrar();
    await inativar(await cadastrar({ bairro: 'Lapa' }));
    await inativar(await cadastrar(RIO));

    expect(await municipios()).toEqual([{ ...SP, bairros: ['Centro'] }]);
    expect(ids(await anuncios(SP))).toEqual([ativo]);
    expect(await anuncios(RIO)).toEqual([]);
  });

  describe('Meus imóveis', () => {
    it('CA16: só os imóveis e os lugares do próprio dono', async () => {
      const daAna = await cadastrar();
      await cadastrar(RIO, beto);

      expect(await meusMunicipios(ana)).toEqual([
        { ...SP, bairros: ['Centro'] },
      ]);
      expect(await meusImoveis(ana, { filtros: RIO })).toEqual([]);
      expect(
        ids(await meusImoveis(ana, { filtros: { tipo: 'APARTAMENTO' } })),
      ).toEqual([daAna]);
    });

    it('CA17: filtros e opções seguem a situação pedida', async () => {
      const ativo = await cadastrar();
      await cadastrar({ tipo: 'CASA' });
      const inativo = await cadastrar(RIO);
      await inativar(inativo);
      const filtros = { tipo: 'APARTAMENTO' };

      expect(ids(await meusImoveis(ana, { filtros }))).toEqual([ativo]);
      expect(
        ids(await meusImoveis(ana, { situacao: 'INATIVO', filtros })),
      ).toEqual([inativo]);
      expect(cidades(await meusMunicipios(ana))).toEqual(['São Paulo']);
      expect(cidades(await meusMunicipios(ana, 'INATIVO'))).toEqual([
        'Rio de Janeiro',
      ]);
    });
  });
});
