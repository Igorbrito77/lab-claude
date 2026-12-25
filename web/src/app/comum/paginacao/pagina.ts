/** Uma página de uma lista, como a API devolve. */
export interface Pagina<T> {
  itens: T[];
  /** De todas as páginas. */
  total: number;
  /** A devolvida, que pode não ser a pedida. */
  pagina: number;
  paginas: number;
}

export type Posicao = Omit<Pagina<unknown>, 'itens'>;

/** Complemento da quantidade encontrada. Com uma página só, não há o que dizer. */
export function descreverPosicao({ pagina, paginas }: Posicao): string {
  return paginas > 1 ? ` · página ${pagina} de ${paginas}` : '';
}

/** A primeira, a última e as vizinhas da atual. O nulo é o intervalo que ficou de fora. */
export function numerosVisiveis(pagina: number, paginas: number): (number | null)[] {
  const visiveis = [1, pagina - 1, pagina, pagina + 1, paginas]
    .filter((numero, indice, todos) => todos.indexOf(numero) === indice)
    .filter((numero) => numero >= 1 && numero <= paginas);
  return visiveis.flatMap((numero, indice) => {
    const pulados = numero - (visiveis[indice - 1] ?? 0) - 1;
    // Reticências no lugar de um número só ocupariam o mesmo espaço, dizendo menos.
    if (pulados === 1) return [numero - 1, numero];
    return pulados ? [null, numero] : [numero];
  });
}
