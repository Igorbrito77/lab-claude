import {
  emCentavos,
  escreverDecimal,
  formatarCep,
  formatarDataHora,
  formatarDecimal,
  formatarMesEAno,
  formatarQuando,
  formatarReais,
  formatarTelefone,
  lerDecimal,
} from './formato';

/** O Intl separa "R$" do número com um espaço especial. */
const comEspacoComum = (texto: string) => texto.replaceAll('\u00a0', ' ');

describe('formato', () => {
  it.each([
    ['1234.10', 'R$ 1.234,10'],
    ['0.01', 'R$ 0,01'],
    ['1500.00', 'R$ 1.500,00'],
    ['9999999999.99', 'R$ 9.999.999.999,99'],
  ])('CA04: mostra %s como %s', (valor, esperado) => {
    expect(comEspacoComum(formatarReais(valor))).toBe(esperado);
  });

  it.each([
    ['1980', 198000n],
    ['1980.5', 198050n],
    ['0.05', 5n],
    ['9999999999.99', 999999999999n],
  ])('converte %s para centavos', (valor, esperado) => {
    expect(emCentavos(valor)).toBe(esperado);
  });

  it('mostra decimal sem zeros à toa', () => {
    expect(formatarDecimal('72.50')).toBe('72,5');
    expect(formatarDecimal('1200.00')).toBe('1.200');
  });

  it.each([
    ['31999990000', '(31) 99999-0000'],
    ['3133330000', '(31) 3333-0000'],
  ])('mostra o telefone %s como %s', (telefone, esperado) => {
    expect(formatarTelefone(telefone)).toBe(esperado);
  });

  it('mostra data e hora no fuso de quem vê', () => {
    const local = new Date(2026, 11, 24, 9, 5);
    expect(formatarDataHora(local.toISOString())).toBe('24/12/2026, 09:05');
  });

  it('mostra mês e ano por extenso, no fuso de quem vê', () => {
    expect(formatarMesEAno(new Date(2026, 10, 30, 23, 59).toISOString())).toBe('novembro de 2026');
    expect(formatarMesEAno(new Date(2026, 2, 1).toISOString())).toBe('março de 2026');
  });

  it.each([
    ['hoje, até no primeiro minuto', new Date(2026, 0, 1, 0, 0), 'Hoje, 00:00'],
    ['ontem, mesmo há poucos minutos', new Date(2025, 11, 31, 23, 59), 'Ontem, 23:59'],
    ['ontem, no primeiro minuto', new Date(2025, 11, 31, 0, 0), 'Ontem, 00:00'],
    ['antes disso', new Date(2025, 11, 30, 23, 59), '30/12/2025, 23:59'],
  ])('diz quando foi: %s', (_, quando, esperado) => {
    const agora = new Date(2026, 0, 1, 0, 5);
    expect(formatarQuando(quando.toISOString(), agora)).toBe(esperado);
  });

  it('mostra o CEP com hífen', () => {
    expect(formatarCep('01000000')).toBe('01000-000');
  });

  it.each([
    ['1234,10', '1234.10'],
    ['1.234,10', '1234.10'],
    ['1.234.567,8', '1234567.8'],
    ['1234', '1234'],
    ['1.234', '1234'],
    [' 0,01 ', '0.01'],
    ['007,5', '7.5'],
  ])('lê %j como %s', (digitado, esperado) => {
    expect(lerDecimal(digitado)).toBe(esperado);
  });

  it.each(['1234.10', '0.01', '9999999999.99'])('escreve e lê de volta %s sem perda', (valor) => {
    expect(lerDecimal(escreverDecimal(valor))).toBe(valor);
  });

  it.each(['1234.10', '1.23', '12.34,56', '1,234', '10,', ',5', '-10', 'mil', '1e3', ''])(
    'não aceita %j',
    (digitado) => {
      expect(lerDecimal(digitado)).toBeNull();
    },
  );
});
