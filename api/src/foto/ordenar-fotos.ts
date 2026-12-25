import type { Foto } from './foto.entity.js';

/**
 * Deixa a capa em primeiro. A lista paginada não pode pedir isto ao banco: com a ordem das fotos na
 * consulta, o TypeORM aplica o limite às fotos, e não aos imóveis.
 */
export function ordenarFotos<T extends { fotos: Foto[] }>(imoveis: T[]): T[] {
  for (const { fotos } of imoveis) {
    fotos.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  }
  return imoveis;
}
