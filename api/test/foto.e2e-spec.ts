import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Foto } from '../src/foto/foto.entity.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import {
  criarDono,
  enviar,
  enviarFoto,
  JPEG,
  limparBanco,
  postarFoto,
  recusa,
  subirApp,
  type Dono,
  type RespostaGraphql,
} from './apoio.js';

const MEGA = 1024 * 1024;
const DADOS = {
  tipo: 'CASA',
  cep: '01000000',
  logradouro: 'Rua A',
  numero: '1',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1000.00',
};

describe('Fotos (e2e)', () => {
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

  const cadastrar = (fotos: string[], mudanca: object = {}) =>
    enviar<{ cadastrarImovel: Imovel }>(
      app,
      `mutation ($dados: DadosImovelInput!) {
        cadastrarImovel(dados: $dados) { id fotos { id url } }
      }`,
      { dados: { ...DADOS, fotos, ...mudanca } },
      ana.cookie,
    );
  const editar = (id: string, fotos: string[], mudanca: object = {}) =>
    enviar<{ editarImovel: Imovel }>(
      app,
      `mutation ($id: ID!, $dados: DadosImovelInput!) {
        editarImovel(id: $id, dados: $dados) { valorAluguel fotos { id } }
      }`,
      { id, dados: { ...DADOS, fotos, ...mudanca } },
      ana.cookie,
    );
  const usarNoPerfil = (foto: string | null) =>
    enviar(
      app,
      'mutation ($foto: ID) { editarPerfil(dados: { nome: "Ana", foto: $foto }) { nome } }',
      { foto },
      ana.cookie,
    );
  const novas = (quantas: number) =>
    Promise.all(
      Array.from({ length: quantas }, () => enviarFoto(app, ana.cookie)),
    );
  const imoveis = () => banco.getRepository(Imovel).count();
  const ids = ({ fotos }: Imovel) => fotos.map(({ id }) => id);
  const gravadas = async (imovelId: string) =>
    (
      await banco
        .getRepository(Foto)
        .find({ where: { imovelId }, order: { ordem: 'ASC' } })
    ).map(({ id }) => id);

  function esperarRecusaDeFotos(resposta: RespostaGraphql<unknown>) {
    expect(recusa(resposta)).toMatchObject({
      codigo: 'DADOS_INVALIDOS',
      campos: [{ campo: 'fotos', mensagem: expect.any(String) as string }],
    });
  }

  describe('envio', () => {
    it('guarda o arquivo e entrega o mesmo conteúdo a quem não tem login', async () => {
      const { body } = await postarFoto(app, ana.cookie).expect(201);
      const { id, url } = body as { id: string; url: string };
      const resposta = await request(app.getHttpServer()).get(url).expect(200);

      expect(url).toBe(`/fotos/${id}`);
      expect(resposta.headers).toMatchObject({
        'content-type': 'image/jpeg',
        'x-content-type-options': 'nosniff',
        'cache-control': expect.stringContaining('immutable') as string,
      });
      expect(Buffer.compare(resposta.body as Buffer, JPEG)).toBe(0);
    });

    it('CA11: recusa arquivo de texto renomeado para .jpg', async () => {
      const texto = Buffer.from('isto não é uma foto');
      const { body } = await postarFoto(app, ana.cookie, texto).expect(400);

      expect(body).toEqual({
        codigo: 'FOTO_INVALIDA',
        message: 'Use uma foto em JPEG, PNG ou WebP.',
      });
      expect(await banco.getRepository(Foto).count()).toBe(0);
    });

    it('CA12: aceita 5 MB e recusa acima disso informando o limite', async () => {
      const deTamanho = (bytes: number) =>
        Buffer.concat([JPEG, Buffer.alloc(bytes - JPEG.length)]);

      await postarFoto(app, ana.cookie, deTamanho(5 * MEGA)).expect(201);
      const { body } = await postarFoto(
        app,
        ana.cookie,
        deTamanho(5 * MEGA + 1),
      ).expect(413);
      expect(body).toEqual({
        codigo: 'FOTO_INVALIDA',
        message: 'Use uma foto de até 5 MB.',
      });
      expect(await banco.getRepository(Foto).count()).toBe(1);
    });

    it('recusa pedido sem arquivo', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/fotos')
        .set('Cookie', ana.cookie)
        .expect(400);
      expect(body).toMatchObject({ codigo: 'FOTO_INVALIDA' });
    });

    it.each([
      '00000000-0000-4000-8000-000000000000',
      'abc',
      '..%2F..%2Fpackage.json',
    ])('informa que a foto %s não existe', async (id) => {
      await request(app.getHttpServer()).get(`/fotos/${id}`).expect(404);
    });
  });

  describe('no cadastro', () => {
    it('CA10: recusa imóvel sem foto', async () => {
      esperarRecusaDeFotos(await cadastrar([]));
      expect(await imoveis()).toBe(0);
    });

    it('CA12: aceita 10 fotos e recusa 11', async () => {
      const onze = await novas(11);

      esperarRecusaDeFotos(await cadastrar(onze));
      expect(await imoveis()).toBe(0);
      expect((await cadastrar(onze.slice(0, 10))).errors).toBeUndefined();
    });

    it('CA13: mantém a ordem de envio', async () => {
      const [a, b, c] = await novas(3);
      const { data } = await cadastrar([c, a, b]);

      expect(ids(data!.cadastrarImovel)).toEqual([c, a, b]);
    });

    it('recusa foto de outro proprietário e não grava o imóvel', async () => {
      const doBeto = await enviarFoto(app, beto.cookie);
      const [minha] = await novas(1);

      esperarRecusaDeFotos(await cadastrar([minha, doBeto]));
      expect(await imoveis()).toBe(0);
    });

    it('recusa foto que já está em outro imóvel, sem tirá-la de lá', async () => {
      const [foto] = await novas(1);
      const { data } = await cadastrar([foto]);

      esperarRecusaDeFotos(await cadastrar([foto], { numero: '2' }));
      expect(await gravadas(data!.cadastrarImovel.id)).toEqual([foto]);
    });
  });

  describe('na edição', () => {
    it('CA14: a segunda foto vira a capa, e a última não pode sair', async () => {
      const [a, b] = await novas(2);
      const { data } = await cadastrar([a, b]);
      const { id } = data!.cadastrarImovel;

      const semA = await editar(id, [b]);
      expect(ids(semA.data!.editarImovel)).toEqual([b]);

      esperarRecusaDeFotos(await editar(id, [], { valorAluguel: '1' }));
      expect(await gravadas(id)).toEqual([b]);
      const { valorAluguel } = await banco
        .getRepository(Imovel)
        .findOneByOrFail({ id });
      expect(valorAluguel).toBe('1000.00');
    });

    it('RN13: inclui foto nova e mantém as outras', async () => {
      const [a, b, c] = await novas(3);
      const { data } = await cadastrar([a, b]);
      const { id } = data!.cadastrarImovel;
      const editado = await editar(id, [a, b, c]);

      expect(ids(editado.data!.editarImovel)).toEqual([a, b, c]);
    });

    it('CA15: imóvel anterior às fotos aceita edição sem foto', async () => {
      const { data } = await cadastrar(await novas(1));
      const { id } = data!.cadastrarImovel;
      await banco.query('TRUNCATE foto');

      const semFoto = await editar(id, [], { valorAluguel: '1500' });
      expect(semFoto.data!.editarImovel).toEqual({
        valorAluguel: '1500.00',
        fotos: [],
      });

      const [foto] = await novas(1);
      const comFoto = await editar(id, [foto]);
      expect(ids(comFoto.data!.editarImovel)).toEqual([foto]);
    });
  });

  it('a foto que sai do perfil continua no imóvel que a usa', async () => {
    const [foto] = await novas(1);
    const { data } = await cadastrar([foto]);
    await usarNoPerfil(foto);
    await usarNoPerfil(null);
    await banco.query("UPDATE foto SET criada_em = now() - interval '25 h'");
    await novas(1);

    expect(await gravadas(data!.cadastrarImovel.id)).toEqual([foto]);
    expect(existsSync(join(process.env.PASTA_FOTOS!, foto))).toBe(true);
  });

  it('CA12 da 006: apaga só as fotos sem uso há mais de 24 horas', async () => {
    const [emUso, antiga, recente, doPerfil] = await novas(4);
    await cadastrar([emUso]);
    await usarNoPerfil(doPerfil);
    await banco.query(
      "UPDATE foto SET criada_em = now() - interval '25 h' WHERE id = ANY($1)",
      [[emUso, antiga, doPerfil]],
    );
    await novas(1);

    const existe = (id: string) =>
      existsSync(join(process.env.PASTA_FOTOS!, id));
    expect([emUso, antiga, recente, doPerfil].map(existe)).toEqual([
      true,
      false,
      true,
      true,
    ]);
    expect(await banco.getRepository(Foto).existsBy({ id: antiga })).toBe(
      false,
    );
  });
});
