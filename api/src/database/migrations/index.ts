import type { MigrationInterface } from 'typeorm';

/** Toda migration gerada precisa ser registrada aqui, em ordem cronológica. */
export const migrations: (new () => MigrationInterface)[] = [];
