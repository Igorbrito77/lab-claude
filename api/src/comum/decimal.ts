/**
 * "1234.1" vira 123410n. Serve para comparar dinheiro sem passar por ponto flutuante. Só recebe decimal
 * já validado, com até 2 casas.
 */
export function emCentavos(decimal: string): bigint {
  const [inteiros, centavos = ''] = decimal.split('.');
  return BigInt(inteiros + centavos.padEnd(2, '0'));
}
