import { DataSource } from 'typeorm';
import { opcoesDoBanco } from '../src/database/opcoes.js';
import { normalizadoNoBanco, normalizar } from '../src/comum/texto.js';

describe('Texto sem acento no banco (e2e)', () => {
  let banco: DataSource;

  beforeAll(async () => {
    banco = await new DataSource(opcoesDoBanco()).initialize();
  });

  afterAll(() => banco?.destroy());

  it.each([
    'José Reis',
    'JOSÉ  da   Conceição',
    'Ângela Müller',
    'Ångström',
    'Nguyễn Văn',
    'ana_lima@example.com',
    "D'Ávila & Filhos 100%",
    'Jose\u0301 com acento separado',
    'ŁÓDŹ',
    'Привет Ёлка',
    'Ana\u00a0Lima\u202f\ufeff e \u2007Filhos',
  ])('normaliza %j como a API', async (texto) => {
    const [{ resultado }] = await banco.query<{ resultado: string }[]>(
      `SELECT ${normalizadoNoBanco('texto')} AS resultado FROM (SELECT $1::text AS texto) t`,
      [texto],
    );
    expect(resultado).toBe(normalizar(texto));
  });
});
