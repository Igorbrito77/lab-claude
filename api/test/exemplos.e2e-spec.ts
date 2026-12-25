import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import {
  CargaInicialService,
  EMAIL_DO_PANCHO,
} from '../src/exemplos/carga-inicial.service.js';
import { IMOVEIS_DE_EXEMPLO } from '../src/exemplos/imoveis-de-exemplo.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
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
  const entrar = (senha: string) =>
    pedir(app, ENTRAR, { dados: { email: EMAIL_DO_PANCHO, senha } });
  const contar = async () => [
    await banco.getRepository(Proprietario).count(),
    await banco.getRepository(Imovel).count(),
  ];

  it('RN33: cria o Pancho com 5 imóveis variados e com fotos', async () => {
    await carregar('primeira');
    const cookie = lerCookie((await entrar('primeira')).headers);
    const { data } = await enviar<{ meusImoveis: Imovel[] }>(
      app,
      '{ meusImoveis { logradouro valorAluguel tipo fotos { id } } }',
      {},
      cookie,
    );
    const lista = data!.meusImoveis;

    expect(lista.map(({ valorAluguel }) => valorAluguel)).toEqual(
      IMOVEIS_DE_EXEMPLO.map(({ valorAluguel }) => valorAluguel).reverse(),
    );
    expect(lista).toHaveLength(5);
    expect(new Set(lista.map(({ tipo }) => tipo)).size).toBe(4);
    for (const { fotos } of lista) {
      expect(fotos.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('CA32: subir de novo não duplica nem desfaz alteração', async () => {
    await carregar('primeira');
    await banco.query(
      "UPDATE imovel SET valor_aluguel = 9999.99, ativo = false WHERE tipo = 'CASA'",
    );
    await carregar('segunda');

    expect(await contar()).toEqual([1, 5]);
    const casa = await banco
      .getRepository(Imovel)
      .findOneByOrFail({ tipo: 'CASA' as Imovel['tipo'] });
    expect(casa).toMatchObject({ valorAluguel: '9999.99', ativo: false });
    expect((await entrar('primeira')).body).toHaveProperty('data.entrar.nome');
    expect((await entrar('segunda')).body).toHaveProperty('errors');
  });

  it('completa o Pancho que a migration criou sem senha', async () => {
    const { id } = await banco
      .getRepository(Proprietario)
      .save({ nome: 'Pancho', email: EMAIL_DO_PANCHO });
    await carregar('primeira');

    expect(await contar()).toEqual([1, 5]);
    expect((await entrar('primeira')).body).toMatchObject({
      data: { entrar: { id } },
    });
  });

  it('sem a senha definida, não cria nada nem impede a aplicação de subir', async () => {
    await carregar(undefined);

    expect(await contar()).toEqual([0, 0]);
  });
});
