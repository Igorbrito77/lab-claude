import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { enviar, subirApp } from './apoio.js';

describe('Saúde (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await subirApp();
  });

  afterAll(() => app?.close());

  it('responde com API e banco no ar', async () => {
    await expect(enviar(app, '{ saude { api banco } }')).resolves.toEqual({
      data: { saude: { api: true, banco: true } },
    });
  });
});
