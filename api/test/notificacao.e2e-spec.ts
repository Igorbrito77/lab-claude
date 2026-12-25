import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Imovel } from '../src/imovel/imovel.entity.js';
import { TipoImovel } from '../src/imovel/tipo-imovel.enum.js';
import type { Notificacao } from '../src/notificacao/notificacao.model.js';
import {
  criarDono,
  ENTRAR,
  enviar,
  lerCookie,
  limparBanco,
  pedir,
  recusa,
  SENHA,
  subirApp,
  type Dono,
} from './apoio.js';

const REGISTRAR = `mutation ($id: ID!, $dados: DadosInteresseInput!) {
  registrarInteresse(imovelId: $id, dados: $dados)
}`;
const NOTIFICACOES = `{
  notificacoes { id imovelId nome tipo bairro criadaEm lida }
  notificacoesNaoLidas
}`;
const MARCAR = `mutation ($ids: [ID!]!) { marcarNotificacoesComoLidas(ids: $ids) }`;

interface Resposta {
  notificacoes: Notificacao[];
  notificacoesNaoLidas: number;
}

describe('Notificações (e2e)', () => {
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

  beforeEach(() => banco.query('TRUNCATE imovel CASCADE'));

  afterAll(() => app?.close());

  /** Direto no banco: aqui o cadastro em si não está em teste. */
  async function criarImovel(dono: Dono, bairro = 'Centro'): Promise<string> {
    const { id } = await banco.getRepository(Imovel).save({
      proprietarioId: dono.id,
      tipo: TipoImovel.CASA,
      cep: '01000000',
      logradouro: 'Rua A',
      numero: '1',
      bairro,
      cidade: 'São Paulo',
      uf: 'SP',
      valorAluguel: '1000.00',
      enderecoChave: `${dono.nome} ${bairro}`,
    });
    return id;
  }

  const registrar = (id: string, nome: string) =>
    enviar(app, REGISTRAR, {
      id,
      dados: {
        nome,
        telefone: '31999990000',
        email: `${nome.toLowerCase()}@example.com`,
      },
    });
  const consultar = async ({ cookie }: Pick<Dono, 'cookie'>) =>
    (await enviar<Resposta>(app, NOTIFICACOES, {}, cookie)).data!;
  const marcar = async (dono: Dono, ids: string[]) =>
    enviar<{ marcarNotificacoesComoLidas: number }>(
      app,
      MARCAR,
      { ids },
      dono.cookie,
    );
  const nomes = ({ notificacoes }: Resposta) =>
    notificacoes.map(({ nome }) => nome);

  it('CA04: o interesse vira notificação não lida, só para o dono do imóvel', async () => {
    const id = await criarImovel(ana);
    expect(await consultar(ana)).toEqual({
      notificacoes: [],
      notificacoesNaoLidas: 0,
    });
    await registrar(id, 'Rita');

    expect(await consultar(ana)).toEqual({
      notificacoes: [
        {
          id: expect.any(String) as string,
          imovelId: id,
          nome: 'Rita',
          tipo: 'CASA',
          bairro: 'Centro',
          criadaEm: expect.any(String) as string,
          lida: false,
        },
      ],
      notificacoesNaoLidas: 1,
    });
    expect(await consultar(beto)).toEqual({
      notificacoes: [],
      notificacoesNaoLidas: 0,
    });
  });

  it('CA05: interesse recusado não gera notificação', async () => {
    const id = await criarImovel(ana);
    await registrar(id, 'Rita');
    const repetido = await registrar(id, 'RITA');

    expect(recusa(repetido)?.codigo).toBe('INTERESSE_REPETIDO');
    expect((await consultar(ana)).notificacoesNaoLidas).toBe(1);
  });

  it('CA06: mostra as 20 mais novas de todos os imóveis, e conta também as que não cabem', async () => {
    const centro = await criarImovel(ana, 'Centro');
    const lapa = await criarImovel(ana, 'Lapa');
    for (let numero = 1; numero <= 21; numero++) {
      await registrar(numero % 2 ? centro : lapa, `P${numero}`);
    }
    const antes = await consultar(ana);
    const [ultima] = antes.notificacoes;

    expect(nomes(antes)).toEqual(
      Array.from({ length: 20 }, (_, posicao) => `P${21 - posicao}`),
    );
    expect(antes.notificacoes[1].bairro).toBe('Lapa');
    expect(antes.notificacoesNaoLidas).toBe(21);

    await marcar(ana, [ultima.id]);
    const depois = await consultar(ana);
    expect(nomes(depois)).toEqual(nomes(antes));
    expect(depois.notificacoes.map(({ lida }) => lida)).toEqual([
      true,
      ...Array<boolean>(19).fill(false),
    ]);
    expect(depois.notificacoesNaoLidas).toBe(20);
  });

  it('CA08: marcar as de um imóvel devolve quantas sobram nos outros', async () => {
    const centro = await criarImovel(ana, 'Centro');
    const lapa = await criarImovel(ana, 'Lapa');
    await registrar(centro, 'Rita');
    await registrar(lapa, 'Caio');
    await registrar(centro, 'Davi');
    const candidatos = async () =>
      (
        await enviar<{
          candidatos: {
            itens: { id: string; novo: boolean; imovel: { id: string } }[];
          };
        }>(
          app,
          '{ candidatos { itens { id novo imovel { id } } } }',
          {},
          ana.cookie,
        )
      ).data!.candidatos.itens.filter(({ imovel }) => imovel.id === centro);
    const mostrados = await candidatos();

    expect(mostrados.map(({ novo }) => novo)).toEqual([true, true]);
    await expect(
      marcar(
        ana,
        mostrados.map(({ id }) => id),
      ),
    ).resolves.toEqual({ data: { marcarNotificacoesComoLidas: 1 } });
    expect((await candidatos()).map(({ novo }) => novo)).toEqual([
      false,
      false,
    ]);
  });

  it('CA16 da 008: recusa marcar mais de 10 de uma vez, e não marca nenhuma', async () => {
    const id = await criarImovel(ana);
    for (let numero = 1; numero <= 11; numero++) {
      await registrar(id, `P${numero}`);
    }
    const { notificacoes } = await consultar(ana);
    const ids = notificacoes.map((notificacao) => notificacao.id);

    expect(recusa(await marcar(ana, ids))).toMatchObject({
      codigo: 'DADOS_INVALIDOS',
      campos: [{ campo: 'ids' }],
    });
    expect((await consultar(ana)).notificacoesNaoLidas).toBe(11);
    await marcar(ana, ids.slice(0, 10));
    expect((await consultar(ana)).notificacoesNaoLidas).toBe(1);
  });

  it('RN09: a que chega depois da consulta continua não lida', async () => {
    const id = await criarImovel(ana);
    await registrar(id, 'Rita');
    const { notificacoes: mostradas } = await consultar(ana);
    await registrar(id, 'Caio');
    await marcar(
      ana,
      mostradas.map((notificacao) => notificacao.id),
    );

    expect((await consultar(ana)).notificacoes).toMatchObject([
      { nome: 'Caio', lida: false },
      { nome: 'Rita', lida: true },
    ]);
  });

  it('CA11: a leitura vale para a conta, em outro login, e guarda a primeira data', async () => {
    const id = await criarImovel(ana);
    await registrar(id, 'Rita');
    const [{ id: notificacao }] = (await consultar(ana)).notificacoes;
    const lidoEm = () => banco.query('SELECT lido_em FROM interesse');
    await marcar(ana, [notificacao]);
    const primeira: unknown = await lidoEm();
    await marcar(ana, [notificacao]);

    expect(await lidoEm()).toEqual(primeira);
    const outroLogin = await pedir(app, ENTRAR, {
      dados: { email: ana.email, senha: SENHA },
    });
    expect(
      await consultar({ cookie: lerCookie(outroLogin.headers) }),
    ).toMatchObject({
      notificacoes: [{ lida: true }],
      notificacoesNaoLidas: 0,
    });
  });

  it('CA12: não mostra nem marca a notificação de outro proprietário', async () => {
    const id = await criarImovel(ana);
    await registrar(id, 'Rita');
    const [{ id: daAna }] = (await consultar(ana)).notificacoes;

    expect(nomes(await consultar(beto))).toEqual([]);
    // A resposta é a mesma de um id que não existe.
    await expect(marcar(beto, [daAna])).resolves.toEqual({
      data: { marcarNotificacoesComoLidas: 0 },
    });
    expect((await consultar(ana)).notificacoesNaoLidas).toBe(1);
  });

  it('CA13: a notificação de imóvel inativado continua na lista e pode ser lida', async () => {
    const id = await criarImovel(ana);
    await registrar(id, 'Rita');
    await banco.getRepository(Imovel).update(id, { ativo: false });
    const { notificacoes, notificacoesNaoLidas } = await consultar(ana);

    expect(notificacoes).toMatchObject([{ nome: 'Rita', imovelId: id }]);
    expect(notificacoesNaoLidas).toBe(1);
    await expect(marcar(ana, [notificacoes[0].id])).resolves.toEqual({
      data: { marcarNotificacoesComoLidas: 0 },
    });
  });

  it('recusa id malformado e aceita lista vazia', async () => {
    expect(recusa(await marcar(ana, ['1; DROP TABLE']))?.codigo).toBe(
      'DADOS_INVALIDOS',
    );
    await expect(marcar(ana, [])).resolves.toEqual({
      data: { marcarNotificacoesComoLidas: 0 },
    });
  });
});
