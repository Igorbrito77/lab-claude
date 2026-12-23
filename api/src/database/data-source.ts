import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { opcoesDoBanco } from './opcoes.js';

/** Usado só pela CLI do TypeORM (scripts migration:*), já compilado em dist-cli. */
export default new DataSource({
  ...opcoesDoBanco(),
  entities: [join(import.meta.dirname, '..', '**', '*.entity.js')],
});
