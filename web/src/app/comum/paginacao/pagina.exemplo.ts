import { Pagina, Posicao } from './pagina';

/** Resposta da API nos testes. Sem a posição, tudo cabe em uma página. */
export function emPagina<T>(itens: T[], posicao: Partial<Posicao> = {}): Pagina<T> {
  return { itens, total: itens.length, pagina: 1, paginas: 1, ...posicao };
}
