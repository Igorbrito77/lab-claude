import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { Proprietario } from '../src/proprietario/proprietario.entity.js';
import { gerarHash } from '../src/proprietario/senha.js';

export interface ErroGraphql {
  message: string;
  extensions?: {
    originalError?: { codigo?: string; [extra: string]: unknown };
  };
}

export interface RespostaGraphql<T> {
  data?: T | null;
  errors?: ErroGraphql[];
}

export async function subirApp(): Promise<INestApplication<App>> {
  const modulo = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication<App> = modulo.createNestApplication();
  await app.init();
  return app;
}

/** Resposta HTTP inteira, para quem precisa ver os cabeçalhos. */
export function pedir(
  app: INestApplication<App>,
  query: string,
  variables: object = {},
  cookie = '',
) {
  return request(app.getHttpServer())
    .post('/graphql')
    .set('Cookie', cookie)
    .send({ query, variables });
}

export async function enviar<T>(
  app: INestApplication<App>,
  query: string,
  variables: object = {},
  cookie = '',
): Promise<RespostaGraphql<T>> {
  const resposta = await pedir(app, query, variables, cookie);
  return resposta.body as RespostaGraphql<T>;
}

/** Só a assinatura importa para a API: o resto do arquivo não é conferido. */
export const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('foto de teste'),
]);

export function postarFoto(
  app: INestApplication<App>,
  cookie: string,
  conteudo: Buffer = JPEG,
  nome = 'foto.jpg',
) {
  return request(app.getHttpServer())
    .post('/fotos')
    .set('Cookie', cookie)
    .attach('foto', conteudo, nome);
}

/** Envia uma foto e devolve o id, pronto para usar em `fotos`. */
export async function enviarFoto(
  app: INestApplication<App>,
  cookie: string,
): Promise<string> {
  const resposta = await postarFoto(app, cookie).expect(201);
  return (resposta.body as { id: string }).id;
}

export const SENHA = 'segredo-de-teste';
export const ENTRAR = `mutation ($dados: CredenciaisInput!) {
  entrar(dados: $dados) { id nome }
}`;

export interface Dono {
  id: string;
  nome: string;
  email: string;
  /** Cookie de um login em vigor. */
  cookie: string;
}

/** Apaga tudo do banco de teste. As outras tabelas dependem de proprietário e vão junto. */
export function limparBanco(app: INestApplication<App>): Promise<unknown> {
  return app.get(DataSource).query('TRUNCATE proprietario CASCADE');
}

/** Cria um proprietário e entra com ele pela API. */
export async function criarDono(
  app: INestApplication<App>,
  nome: string,
): Promise<Dono> {
  const email = `${nome.toLowerCase()}@example.com`;
  const { id } = await app
    .get(DataSource)
    .getRepository(Proprietario)
    .save({ nome, email, senhaHash: await gerarHash(SENHA) });
  const resposta = await pedir(app, ENTRAR, { dados: { email, senha: SENHA } });
  return { id, nome, email, cookie: lerCookie(resposta.headers) };
}

/** O cookie que a API mandou gravar, só com nome e valor. */
export function lerCookie(cabecalhos: Record<string, unknown>): string {
  const [cookie = ''] = (cabecalhos['set-cookie'] ?? []) as string[];
  return cookie.split(';')[0];
}

/** Dados da recusa: código e extras, como o front recebe. */
export function recusa(resposta: RespostaGraphql<unknown>) {
  return resposta.errors?.[0]?.extensions?.originalError;
}
