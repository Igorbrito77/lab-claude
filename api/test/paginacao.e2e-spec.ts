import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Foto } from '../src/foto/foto.entity.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import {
  criarDono,
  enviar,
  limparBanco,
  recusa,
  subirApp,
  type Dono,
} from './apoio.js';

const ANUNCIOS = `query ($pagina: Int, $filtros: FiltrosImovelInput) {
  anuncios(pagina: $pagina, filtros: $filtros) {
    itens { id numero fotos { id } } total pagina paginas
  }
}`;
const MEUS_IMOVEIS = `query ($pagina: Int, $situacao: SituacaoImovel) {
  meusImoveis(pagina: $pagina, situacao: $situacao) {
    itens { id numero fotos { id } } total pagina paginas
  }
}`;

interface Resposta {
  itens: { id: string; numero: string; fotos: { id: string }[] }[];
  total: number;
  pagina: number;
  paginas: number;
}

describe('Paginação das listas (e2e, spec 008)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;
  let ana: Dono;
  let beto: Dono;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
    await limparBanco(app);
    ana = await criarDono(app, 'Ana');
    beto = await criarDono(app, 'Beto');
  });

  beforeEach(() => banco.query('TRUNCATE imovel, foto CASCADE'));

  afterAll(() => app?.close());

  /**
   * Direto no banco, porque pela API seriam centenas de pedidos. O número é a ordem de cadastro, e as 3
   * fotos de cada um são gravadas da última para a primeira. Todos têm a mesma data, para o desempate contar.
   */
  async function criarImoveis(
    quantidade: number,
    mudanca: Partial<Imovel> = {},
    dono = ana,
  ): Promise<void> {
    const { identifiers } = await banco.getRepository(Imovel).insert(
      Array.from({ length: quantidade }, (_, indice) => ({
        proprietarioId: dono.id,
        tipo: 'CASA' as Imovel['tipo'],
        cep: '01000000',
        logradouro: 'Rua A',
        numero: String(indice + 1),
        bairro: 'Centro',
        cidade: 'São Paulo',
        uf: 'SP',
        valorAluguel: '1000.00',
        criadoEm: new Date('2026-12-01T12:00:00Z'),
        enderecoChave: `${dono.nome} ${indice} ${JSON.stringify(mudanca)}`,
        ...mudanca,
      })),
    );
    await banco.getRepository(Foto).insert(
      identifiers.flatMap(({ id }) =>
        [2, 1, 0].map((ordem) => ({
          proprietarioId: dono.id,
          imovelId: id as string,
          ordem,
          tipo: 'image/jpeg',
        })),
      ),
    );
  }

  async function anuncios(pagina?: number, filtros?: object) {
    const { data, errors } = await enviar<{ anuncios: Resposta }>(
      app,
      ANUNCIOS,
      { pagina, filtros },
    );
    expect(errors).toBeUndefined();
    return data!.anuncios;
  }

  describe('Imóveis para alugar', () => {
    it('CA01: 40 imóveis são 16, 16 e 8, sem repetir nem pular nenhum', async () => {
      await criarImoveis(40);
      const paginas = [await anuncios(), await anuncios(2), await anuncios(3)];

      expect(paginas.map(({ itens }) => itens.length)).toEqual([16, 16, 8]);
      for (const [indice, { total, pagina, paginas: todas }] of [
        ...paginas.entries(),
      ]) {
        expect({ total, pagina, todas }).toEqual({
          total: 40,
          pagina: indice + 1,
          todas: 3,
        });
      }
      const vistos = paginas.flatMap(({ itens }) => itens.map(({ id }) => id));
      expect(new Set(vistos).size).toBe(40);
    });

    it('CA01: segue do mais recente ao mais antigo, com a capa em primeiro', async () => {
      await criarImoveis(20);
      await banco.query(
        "UPDATE imovel SET criado_em = criado_em + numero::int * interval '1 minute'",
      );
      const { itens } = await anuncios(1);

      expect(itens.map(({ numero }) => Number(numero))).toEqual(
        Array.from({ length: 16 }, (_, posicao) => 20 - posicao),
      );
      for (const { id, fotos } of itens) {
        const gravadas = await banco
          .getRepository(Foto)
          .find({ where: { imovelId: id }, order: { ordem: 'ASC' } });
        expect(fotos.map((foto) => foto.id)).toEqual(
          gravadas.map((foto) => foto.id),
        );
        expect(fotos).toHaveLength(3);
      }
    });

    it('CA02: 16 cabem em uma página, e 17 não', async () => {
      await criarImoveis(16);
      expect(await anuncios()).toMatchObject({ total: 16, paginas: 1 });

      await criarImoveis(1, { bairro: 'Lapa' });
      expect(await anuncios()).toMatchObject({ total: 17, paginas: 2 });
    });

    it('CA04 e CA06: o filtro vale para todas, e depois da última vem a última', async () => {
      await criarImoveis(17);
      await criarImoveis(3, { bairro: 'Lapa', cidade: 'Santos' });
      const filtros = { cidade: 'São Paulo', uf: 'SP' };

      expect(await anuncios(99, filtros)).toMatchObject({
        total: 17,
        pagina: 2,
        paginas: 2,
        itens: [expect.anything()],
      });
      expect(await anuncios(2, { ...filtros, tipo: 'TERRENO' })).toEqual({
        itens: [],
        total: 0,
        pagina: 1,
        paginas: 1,
      });
    });

    it('CA17: inativo não conta nem cria página', async () => {
      await criarImoveis(10);
      await criarImoveis(6, {}, beto);
      await criarImoveis(5, { ativo: false, bairro: 'Lapa' });

      const { itens, ...resto } = await anuncios();
      expect(resto).toEqual({ total: 16, pagina: 1, paginas: 1 });
      expect(itens).toHaveLength(16);
    });

    it.each([0, -1])('CA16: recusa a página %i', async (pagina) => {
      const resposta = await enviar(app, ANUNCIOS, { pagina });
      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'pagina' }],
      });
    });
  });

  describe('Meus imóveis', () => {
    async function meusImoveis(variaveis: object = {}, dono = ana) {
      const { data, errors } = await enviar<{ meusImoveis: Resposta }>(
        app,
        MEUS_IMOVEIS,
        variaveis,
        dono.cookie,
      );
      expect(errors).toBeUndefined();
      return data!.meusImoveis;
    }

    it('CA01 e CA17: só os do dono, na situação pedida, sem repetir nem pular', async () => {
      await criarImoveis(40);
      await criarImoveis(20, {}, beto);
      await criarImoveis(17, { ativo: false, bairro: 'Lapa' });
      const paginas = [
        await meusImoveis(),
        await meusImoveis({ pagina: 2 }),
        await meusImoveis({ pagina: 3 }),
      ];

      expect(paginas.map(({ itens }) => itens.length)).toEqual([16, 16, 8]);
      expect(paginas[2]).toMatchObject({ total: 40, pagina: 3, paginas: 3 });
      const vistos = paginas.flatMap(({ itens }) => itens);
      expect(new Set(vistos.map(({ id }) => id)).size).toBe(40);
      expect(vistos.every(({ fotos }) => fotos.length === 3)).toBe(true);
      expect(await meusImoveis({ situacao: 'INATIVO' })).toMatchObject({
        total: 17,
        paginas: 2,
      });
      expect(await meusImoveis({}, beto)).toMatchObject({ total: 20 });
    });

    it('CA07: ao inativar, o seguinte ocupa a vaga, e a página que ficou vazia vira a anterior', async () => {
      await criarImoveis(17);
      const { itens } = await meusImoveis();
      const [ultimo] = (await meusImoveis({ pagina: 2 })).itens;
      const inativar = (id: string) =>
        enviar(
          app,
          'mutation ($id: ID!) { inativarImovel(id: $id) { id } }',
          { id },
          ana.cookie,
        );

      await inativar(itens[3].id);
      const primeira = await meusImoveis();
      expect(primeira).toMatchObject({ total: 16, paginas: 1 });
      expect(primeira.itens.at(-1)!.id).toBe(ultimo.id);

      await criarImoveis(1, { bairro: 'Lapa' });
      await inativar((await meusImoveis({ pagina: 2 })).itens[0].id);
      const pedida = await meusImoveis({ pagina: 2 });
      expect(pedida).toMatchObject({ total: 16, pagina: 1, paginas: 1 });
      expect(pedida.itens).toHaveLength(16);
    });

    it('CA16: recusa a página 0', async () => {
      const resposta = await enviar(
        app,
        MEUS_IMOVEIS,
        { pagina: 0 },
        ana.cookie,
      );
      expect(recusa(resposta)?.codigo).toBe('DADOS_INVALIDOS');
    });
  });

  it.each(['anuncios', 'meusImoveis', 'candidatos'])(
    'CA16: %s não deixa escolher o tamanho da página',
    async (consulta) => {
      for (const argumento of ['tamanho', 'porPagina', 'limite', 'take']) {
        const { data, errors } = await enviar(
          app,
          `{ ${consulta}(${argumento}: 1000) { total } }`,
          {},
          ana.cookie,
        );
        expect(data).toBeUndefined();
        expect(errors![0].message).toContain(`Unknown argument "${argumento}"`);
      }
    },
  );
});
