import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { SaudeService } from './saude.service.js';

describe('SaudeService', () => {
  const query = vi.fn();
  let service: SaudeService;

  beforeEach(async () => {
    query.mockReset();
    const modulo = await Test.createTestingModule({
      providers: [SaudeService, { provide: DataSource, useValue: { query } }],
    }).compile();
    service = modulo.get(SaudeService);
  });

  it('informa o banco no ar quando a consulta responde', async () => {
    query.mockResolvedValue([]);
    await expect(service.verificar()).resolves.toEqual({
      api: true,
      banco: true,
    });
  });

  it('informa o banco fora do ar sem derrubar a API', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    query.mockRejectedValue(new Error('sem conexão'));
    await expect(service.verificar()).resolves.toEqual({
      api: true,
      banco: false,
    });
  });
});
