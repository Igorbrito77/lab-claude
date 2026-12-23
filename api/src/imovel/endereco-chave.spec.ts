import {
  montarEnderecoChave,
  type EnderecoComparavel,
} from './endereco-chave.js';

describe('montarEnderecoChave', () => {
  const base: EnderecoComparavel = {
    cep: '01000000',
    logradouro: 'Rua São João',
    numero: '10A',
    complemento: 'Apto 2',
  };
  const chave = (mudanca: Partial<EnderecoComparavel> = {}) =>
    montarEnderecoChave({ ...base, ...mudanca });

  it.each<[string, Partial<EnderecoComparavel>]>([
    ['hífen no CEP', { cep: '01000-000' }],
    ['maiúsculas', { logradouro: 'RUA SÃO JOÃO', numero: '10a' }],
    ['falta de acento', { logradouro: 'Rua Sao Joao' }],
    ['acento em forma decomposta', { logradouro: 'Rua Sa\u0303o Joa\u0303o' }],
    ['espaços nas pontas', { complemento: '  Apto 2 ' }],
    ['espaços repetidos', { logradouro: 'Rua  São   João' }],
  ])('ignora diferença de %s', (_diferenca, mudanca) => {
    expect(chave(mudanca)).toBe(chave());
  });

  it.each([null, undefined, '', '   '])(
    'trata complemento %j como não informado',
    (complemento) => {
      expect(chave({ complemento })).toBe(chave({ complemento: null }));
    },
  );

  it.each<[string, Partial<EnderecoComparavel>]>([
    ['CEP', { cep: '01000001' }],
    ['logradouro', { logradouro: 'Rua São José' }],
    ['número', { numero: '10B' }],
    ['complemento', { complemento: 'Apto 3' }],
    ['complemento ausente', { complemento: null }],
  ])('diferencia endereços por %s', (_campo, mudanca) => {
    expect(chave(mudanca)).not.toBe(chave());
  });

  it('não mistura o número com o complemento', () => {
    expect(chave({ numero: '1', complemento: '2' })).not.toBe(
      chave({ numero: '12', complemento: null }),
    );
  });
});
