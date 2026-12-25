/**
 * Para comparar textos sem diferenciar maiúsculas, acentos e espaços sobrando.
 *
 * As chaves de endereço gravadas no banco dependem dela: mudar exige migration para recalculá-las.
 */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
