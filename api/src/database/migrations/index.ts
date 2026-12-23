import type { MigrationInterface } from 'typeorm';
import { CriaImovel1798059988130 } from './1798059988130-CriaImovel.js';

/** Toda migration gerada precisa ser registrada aqui, em ordem cronológica. */
export const migrations: (new () => MigrationInterface)[] = [
  CriaImovel1798059988130,
];
