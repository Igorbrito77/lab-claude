import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('Saúde (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(() => app?.close());

  it('responde com API e banco no ar', async () => {
    const resposta = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ saude { api banco } }' })
      .expect(200);

    expect(resposta.body).toEqual({
      data: { saude: { api: true, banco: true } },
    });
  });
});
