import { criarValidacao, DadosInvalidos } from '../../comum/validacao.js';
import { DadosCadastroInput } from './dados-cadastro.input.js';

describe('DadosCadastroInput', () => {
  const validos = {
    nome: 'Rita',
    email: 'rita@example.com',
    senha: '12345678',
  };
  const validacao = criarValidacao();

  const validar = (mudanca: object): Promise<DadosCadastroInput> =>
    validacao.transform(
      { ...validos, ...mudanca },
      { type: 'body', metatype: DadosCadastroInput },
    ) as Promise<DadosCadastroInput>;

  it.each([
    ['nome', '  Rita Lima ', 'Rita Lima'],
    ['nome', 'a'.repeat(120), 'a'.repeat(120)],
    ['email', ' rita@example.com ', 'rita@example.com'],
    ['senha', '  123456  ', '  123456  '],
    ['senha', 'a'.repeat(200), 'a'.repeat(200)],
    ['telefone', undefined, undefined],
    ['telefone', null, null],
    ['telefone', ' ', null],
    ['telefone', '(31) 99999-0000', '31999990000'],
    ['telefone', '31 3333-0000', '3133330000'],
  ])('aceita %s = %j', async (campo, enviado, esperado) => {
    const dados = await validar({ [campo]: enviado });
    expect(dados[campo as keyof DadosCadastroInput]).toBe(esperado);
  });

  it.each([
    ['nome', '   '],
    ['nome', 'a'.repeat(121)],
    ['email', ' '],
    ['email', 'rita@'],
    ['email', `${'a'.repeat(250)}@example.com`],
    ['senha', ''],
    ['senha', '1234567'],
    ['senha', 'a'.repeat(201)],
    ['telefone', '99990000'],
    ['telefone', '31 9999a-0000'],
  ])('recusa %s = %j', async (campo, enviado) => {
    const erro: unknown = await validar({ [campo]: enviado }).catch(
      (e: unknown) => e,
    );
    expect(erro).toBeInstanceOf(DadosInvalidos);
    expect((erro as DadosInvalidos).getResponse()).toMatchObject({
      campos: [{ campo }],
    });
  });
});
