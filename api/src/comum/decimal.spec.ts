import { emCentavos } from './decimal.js';

describe('emCentavos', () => {
  it.each([
    ['0', 0n],
    ['1980', 198000n],
    ['1980.5', 198050n],
    ['1980.05', 198005n],
    // Como number, este valor perderia os centavos ao ser multiplicado.
    ['9999999999.99', 999999999999n],
  ])('converte %s', (decimal, esperado) => {
    expect(emCentavos(decimal)).toBe(esperado);
  });
});
