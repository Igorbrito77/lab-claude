import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

// Os e2e usam sempre o banco de teste, nunca o de desenvolvimento.
const urlDeTeste = process.env.DATABASE_URL_TEST;
if (!urlDeTeste) throw new Error('DATABASE_URL_TEST não definida');

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    env: {
      DATABASE_URL: urlDeTeste,
      // Pasta própria, para os testes não tocarem nas fotos de desenvolvimento.
      PASTA_FOTOS: mkdtempSync(join(tmpdir(), 'fotos-')),
    },
    fileParallelism: false,
  },
});
