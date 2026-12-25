import { criarValidacao, DadosInvalidos } from '../../comum/validacao.js';
import { DadosInteresseInput } from './dados-interesse.input.js';

describe('DadosInteresseInput', () => {
  const validos = {
    nome: 'Rita',
    telefone: '31999990000',
    email: 'rita@example.com',
  };
  const validacao = criarValidacao();

  const validar = (mudanca: object): Promise<DadosInteresseInput> =>
    validacao.transform(
      { ...validos, ...mudanca },
      { type: 'body', metatype: DadosInteresseInput },
    ) as Promise<DadosInteresseInput>;

  it('aceita sem mensagem', async () => {
    await expect(validar({})).resolves.toMatchObject(validos);
  });

  it.each([
    ['nome', '  Rita Lima ', 'Rita Lima'],
    ['nome', 'a'.repeat(120), 'a'.repeat(120)],
    ['telefone', '(31) 99999-0000', '31999990000'],
    ['telefone', '31 3333-0000', '3133330000'],
    ['email', ' rita@example.com ', 'rita@example.com'],
    ['mensagem', '   ', null],
    ['mensagem', 'a'.repeat(1000), 'a'.repeat(1000)],
  ])('aceita %s = %j', async (campo, enviado, esperado) => {
    const dados = await validar({ [campo]: enviado });
    expect(dados[campo as keyof DadosInteresseInput]).toBe(esperado);
  });

  it.each([
    ['nome', '   '],
    ['nome', 'a'.repeat(121)],
    ['telefone', ''],
    ['telefone', '99990000'],
    ['telefone', '319999900001'],
    ['telefone', '31 9999a-0000'],
    ['email', ' '],
    ['email', 'rita'],
    ['email', 'rita@'],
    ['email', `${'a'.repeat(250)}@example.com`],
    ['mensagem', 'a'.repeat(1001)],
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
