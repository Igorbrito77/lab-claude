import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { CargaInicialService } from '../src/exemplos/carga-inicial.service.js';
import { MARINA } from '../src/exemplos/marina.js';
import { PANCHO } from '../src/exemplos/pancho.js';
import { TOBIAS } from '../src/exemplos/tobias.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import { Interesse } from '../src/interesse/interesse.entity.js';
import { Proprietario } from '../src/proprietario/proprietario.entity.js';
import {
  enviar,
  ENTRAR,
  lerCookie,
  limparBanco,
  pedir,
  subirApp,
} from './apoio.js';

describe('Dados de exemplo (e2e)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
  });

  beforeEach(() => limparBanco(app));

  afterAll(() => app?.close());

  const carregar = (senha?: string) =>
    app.get(CargaInicialService).executar(senha);
  const entrar = (senha: string, { email } = PANCHO) =>
    pedir(app, ENTRAR, { dados: { email, senha } });
  const contar = async () => [
    await banco.getRepository(Proprietario).count(),
    await banco.getRepository(Imovel).count(),
    await banco.getRepository(Interesse).count(),
  ];
  const TUDO = [3, 29, 28];

  /** Entra com a senha da carga e devolve os dados pedidos. */
  async function ver<T>(query: string, dono = PANCHO): Promise<T> {
    const cookie = lerCookie((await entrar('primeira', dono)).headers);
    const { data, errors } = await enviar<T>(app, query, {}, cookie);
    expect(errors).toBeUndefined();
    return data!;
  }

  it('RN33: cria o Pancho com 5 imóveis variados e com fotos', async () => {
    await carregar('primeira');
    const { meusImoveis } = await ver<{ meusImoveis: { itens: Imovel[] } }>(
      '{ meusImoveis { itens { logradouro valorAluguel tipo fotos { id } } } }',
    );
    const lista = meusImoveis.itens;

    expect(lista.map(({ valorAluguel }) => valorAluguel)).toEqual(
      PANCHO.imoveis.map(({ valorAluguel }) => valorAluguel).reverse(),
    );
    expect(lista).toHaveLength(5);
    expect(new Set(lista.map(({ tipo }) => tipo)).size).toBe(4);
    for (const { fotos } of lista) {
      expect(fotos.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('CA19 da 008: cria também a Marina e o Tobias, com imóveis e candidatos', async () => {
    await carregar('primeira');
    const RESUMO = `{
      meusImoveis { total paginas }
      candidatos { total paginas }
      soNovos: candidatos(filtros: { soNovos: true }) { total }
      notificacoesNaoLidas
    }`;
    interface Resumo {
      meusImoveis: { total: number; paginas: number };
      candidatos: { total: number; paginas: number };
      soNovos: { total: number };
      notificacoesNaoLidas: number;
    }
    const daMarina = await ver<Resumo>(RESUMO, MARINA);
    const doTobias = await ver<Resumo>(RESUMO, TOBIAS);
    const doPancho = await ver<Resumo>(RESUMO);

    expect(await contar()).toEqual(TUDO);
    expect(daMarina.meusImoveis).toEqual({ total: 18, paginas: 2 });
    expect(daMarina.candidatos).toEqual({ total: 24, paginas: 3 });
    expect(daMarina.soNovos.total).toBe(12);
    expect(daMarina.notificacoesNaoLidas).toBe(12);
    expect(doTobias.meusImoveis).toEqual({ total: 6, paginas: 1 });
    expect(doTobias.candidatos).toEqual({ total: 4, paginas: 1 });
    expect(doTobias.notificacoesNaoLidas).toBe(1);
    expect(doPancho.candidatos.total).toBe(0);

    // Um imóvel sozinho passa de uma página de candidatos.
    const { imovelId } = await banco
      .getRepository(Interesse)
      .findOneByOrFail({ email: 'rita.lima@example.com' });
    expect(await banco.getRepository(Interesse).countBy({ imovelId })).toBe(13);
    const apartamentos = { tipo: 'APARTAMENTO' as Imovel['tipo'] };
    expect(await banco.getRepository(Imovel).countBy(apartamentos)).toBe(18);
  });

  /** Como a versão anterior deixava o banco. */
  async function carregarSoOPancho(): Promise<void> {
    await carregar('primeira');
    await banco.query('DELETE FROM interesse');
    await banco.query(
      `DELETE FROM foto USING proprietario p
        WHERE p.id = proprietario_id AND p.nome <> 'Pancho'`,
    );
    await banco.query(
      `DELETE FROM imovel USING proprietario p
        WHERE p.id = proprietario_id AND p.nome <> 'Pancho'`,
    );
    await banco.query("DELETE FROM proprietario WHERE nome <> 'Pancho'");
    expect(await contar()).toEqual([1, 5, 0]);
  }

  /** De quem é cada imóvel, na ordem da listagem. */
  const donos = async () =>
    (
      await banco.getRepository(Imovel).find({
        relations: { proprietario: true },
        order: { criadoEm: 'DESC' },
      })
    ).map(({ proprietario }) => proprietario!.nome);
  const PANCHO_NA_FRENTE = [
    ...Array<string>(5).fill('Pancho'),
    ...Array<string>(6).fill('Tobias'),
    ...Array<string>(18).fill('Marina'),
  ];

  it('RN24 da 008: os outros entram atrás até de imóveis muito antigos', async () => {
    await carregarSoOPancho();
    await banco.query(
      "UPDATE imovel SET criado_em = criado_em - interval '2 years'",
    );
    await carregar('segunda');

    expect(await contar()).toEqual(TUDO);
    expect(await donos()).toEqual(PANCHO_NA_FRENTE);
  });

  it('CA20 da 008: quem já tinha o Pancho recebe os outros, sem mudar o que havia', async () => {
    await carregarSoOPancho();
    await banco.query(
      "UPDATE imovel SET valor_aluguel = 9999.99 WHERE tipo = 'CASA'",
    );
    await banco.query("UPDATE imovel SET ativo = false WHERE tipo = 'TERRENO'");

    await carregar('segunda');
    expect(await contar()).toEqual(TUDO);
    await banco.query(
      "UPDATE imovel SET valor_aluguel = 7777.77 WHERE bairro = 'Botafogo'",
    );
    await carregar('terceira');

    expect(await contar()).toEqual(TUDO);
    expect(await donos()).toEqual(PANCHO_NA_FRENTE);
    const imoveis = await banco
      .getRepository(Imovel)
      .find({ order: { criadoEm: 'DESC' } });
    expect(imoveis[0]).toMatchObject({ valorAluguel: '9999.99' });
    expect(imoveis[4]).toMatchObject({ tipo: 'TERRENO', ativo: false });
    expect(imoveis.find(({ bairro }) => bairro === 'Botafogo')).toMatchObject({
      valorAluguel: '7777.77',
    });
    expect((await entrar('primeira')).body).toHaveProperty('data.entrar.nome');
    expect((await entrar('segunda', MARINA)).body).toHaveProperty(
      'data.entrar.nome',
    );
  });

  it('CA32: subir de novo não duplica nem desfaz alteração', async () => {
    await carregar('primeira');
    await banco.query(
      "UPDATE imovel SET valor_aluguel = 9999.99, ativo = false WHERE tipo = 'CASA'",
    );
    await carregar('segunda');

    expect(await contar()).toEqual(TUDO);
    const casas = await banco
      .getRepository(Imovel)
      .findBy({ tipo: 'CASA' as Imovel['tipo'] });
    expect(casas).toHaveLength(5);
    for (const casa of casas) {
      expect(casa).toMatchObject({ valorAluguel: '9999.99', ativo: false });
    }
    expect((await entrar('primeira')).body).toHaveProperty('data.entrar.nome');
    expect((await entrar('segunda')).body).toHaveProperty('errors');
  });

  it('completa o Pancho que a migration criou sem senha', async () => {
    const { id } = await banco
      .getRepository(Proprietario)
      .save({ nome: PANCHO.nome, email: PANCHO.email });
    await carregar('primeira');

    expect(await contar()).toEqual(TUDO);
    expect((await entrar('primeira')).body).toMatchObject({
      data: { entrar: { id } },
    });
  });

  it('sem a senha definida, não cria nada nem impede a aplicação de subir', async () => {
    await carregar(undefined);

    expect(await contar()).toEqual([0, 0, 0]);
  });
});
