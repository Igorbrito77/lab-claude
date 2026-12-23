import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions.js';
import { migrations } from './migrations/index.js';

/** Configuração única do banco, usada pela aplicação e pela CLI de migrations. */
export function opcoesDoBanco(): PostgresDataSourceOptions {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida');

  // synchronize fica sempre desligado: toda mudança de schema passa por migration.
  return { type: 'postgres', url, migrations, synchronize: false };
}
