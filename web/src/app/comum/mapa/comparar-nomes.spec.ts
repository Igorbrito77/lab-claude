import { mesmoNome } from './comparar-nomes';

describe('mesmoNome', () => {
  it.each([
    ['Avenida Paulista', 'Av. Paulista'],
    ['rua doutor vila nova', 'R. Dr. Vila Nova'],
    ['Praça da Sé', 'Pça. da Se'],
    ["Santa Bárbara d'Oeste", 'Santa Bárbara d’Oeste'],
  ])('%s é %s', (a, b) => {
    expect(mesmoNome(a, b)).toBe(true);
  });

  it.each([
    ['Avenida Paulista', 'Rua Nazaré Paulista'],
    ['Rua Paulista', 'Avenida Paulista'],
    ['Rua Vila Nova', 'Rua Doutor Vila Nova'],
    ['Rua 1', 'Rua 10'],
  ])('%s não é %s', (a, b) => {
    expect(mesmoNome(a, b)).toBe(false);
  });
});
