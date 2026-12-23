import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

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

export async function enviar<T>(
  app: INestApplication<App>,
  query: string,
  variables: object = {},
): Promise<RespostaGraphql<T>> {
  const resposta = await request(app.getHttpServer())
    .post('/graphql')
    .send({ query, variables });
  return resposta.body as RespostaGraphql<T>;
}

/** Dados da recusa: código e extras, como o front recebe. */
export function recusa(resposta: RespostaGraphql<unknown>) {
  return resposta.errors?.[0]?.extensions?.originalError;
}
