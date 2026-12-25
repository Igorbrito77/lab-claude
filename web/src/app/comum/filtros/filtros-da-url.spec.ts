import { convertToParamMap, Params } from '@angular/router';
import { escreverFiltros, lerFiltros } from './filtros-da-url';

const ler = (parametros: Params) => lerFiltros(convertToParamMap(parametros));

describe('filtros no endereço da página', () => {
  const COMPLETO = {
    cidade: 'São Paulo',
    uf: 'SP',
    bairro: 'Bela Vista',
    tipo: 'APARTAMENTO',
    quartos: '2',
    precoMinimo: '1980',
    precoMaximo: '4350.50',
  };

  it('lê todos e escreve de volta o mesmo endereço', () => {
    const filtros = ler(COMPLETO);

    expect(filtros).toEqual({
      cidade: 'São Paulo',
      uf: 'SP',
      bairro: 'Bela Vista',
      tipo: 'APARTAMENTO',
      quartosMinimo: 2,
      precoMinimo: '1980',
      precoMaximo: '4350.50',
    });
    expect(escreverFiltros(filtros)).toEqual({ ...COMPLETO, quartos: 2 });
  });

  it('tira do endereço o filtro que não foi informado', () => {
    expect(escreverFiltros({ tipo: 'CASA' })).toEqual({
      cidade: null,
      uf: null,
      bairro: null,
      tipo: 'CASA',
      quartos: null,
      precoMinimo: null,
      precoMaximo: null,
    });
  });

  it.each<[string, Params]>([
    ['tipo que não existe', { tipo: 'CASTELO' }],
    ['tipo com nome de propriedade de objeto', { tipo: 'toString' }],
    ['quartos fora das opções', { quartos: '5' }],
    ['quartos que não são número', { quartos: 'dois' }],
    ['preço fora do formato', { precoMinimo: 'abc', precoMaximo: '1.980,00' }],
    ['mínimo maior que o máximo', { precoMinimo: '1000.01', precoMaximo: '1000' }],
    ['cidade sem UF', { cidade: 'São Paulo', bairro: 'Lapa' }],
    ['UF que não existe', { cidade: 'São Paulo', uf: 'XX' }],
    ['bairro sem cidade', { uf: 'SP', bairro: 'Lapa' }],
    ['cidade maior que o cadastro aceita', { cidade: 'a'.repeat(81), uf: 'SP' }],
    ['valores vazios', { cidade: ' ', uf: '', tipo: '', precoMinimo: '' }],
    ['parâmetro desconhecido', { ordem: 'preco' }],
  ])('RN15: ignora %s', (_caso, parametros) => {
    expect(ler(parametros)).toEqual({});
  });

  it('CA11: o valor inválido não derruba os outros', () => {
    expect(ler({ tipo: 'CASTELO', quartos: '2' })).toEqual({ quartosMinimo: 2 });
  });
});
