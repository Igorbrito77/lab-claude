import { IMOVEL } from '../imoveis/imovel.exemplo';
import { descreverFoto, escreverEndereco, nomearImovel, resumirMedidas } from './imovel';

describe('resumirMedidas', () => {
  it.each([
    [2, '72.50', '2 quartos · 72,5 m²'],
    [1, null, '1 quarto'],
    [0, null, '0 quartos'],
    [null, '1200.00', '1.200 m²'],
    [null, null, ''],
  ])('com %s quartos e área %s mostra "%s"', (quartos, areaM2, esperado) => {
    expect(resumirMedidas({ ...IMOVEL, quartos, areaM2 })).toBe(esperado);
  });
});

it('descreve a foto sem expor o endereço', () => {
  expect(descreverFoto(IMOVEL)).toBe('Apartamento em Centro, São Paulo/SP');
});

it('nomeia pelo tipo e pelo bairro', () => {
  expect(nomearImovel(IMOVEL)).toBe('Apartamento em Centro');
});

it('escreve o endereço com o complemento, se houver', () => {
  expect(escreverEndereco(IMOVEL)).toBe('Rua São João, 10, Apto 2');
  expect(escreverEndereco({ ...IMOVEL, complemento: null })).toBe('Rua São João, 10');
});
