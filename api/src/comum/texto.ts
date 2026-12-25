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

/** Para `LIKE`: procura o texto em qualquer posição, e `\`, `%` e `_` digitados valem como texto comum. */
export function contendo(texto: string): string {
  return `%${texto.replace(/[\\%_]/g, '\\$&')}%`;
}

/** O `\s` do Postgres deixa de fora os espaços que não quebram linha, comuns em texto colado. */
const ESPACOS = '[\\s\\u00a0\\u2007\\u202f\\ufeff]+';

/**
 * Para comparar textos no Postgres com a ideia de `normalizar`. Use dos dois lados, na coluna e no
 * parâmetro: `normalizar` remove acentos de mais alfabetos, e com ela de um lado só o nome não seria achado.
 * Entra no SQL como está: passe só coluna ou `:parametro` escritos no código, nunca texto de fora.
 */
export function normalizadoNoBanco(expressao: string): string {
  const semAcento = `regexp_replace(lower(normalize(${expressao}, NFD)), '[\\u0300-\\u036f]', '', 'g')`;
  return `regexp_replace(${semAcento}, '${ESPACOS}', ' ', 'g')`;
}
