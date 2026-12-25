import { criarValidacao, DadosInvalidos } from '../../comum/validacao.js';
import { DadosPerfilInput } from './dados-perfil.input.js';

describe('DadosPerfilInput', () => {
  const validacao = criarValidacao();

  const validar = (mudanca: object): Promise<DadosPerfilInput> =>
    validacao.transform(
      { nome: 'Rita', ...mudanca },
      { type: 'body', metatype: DadosPerfilInput },
    ) as Promise<DadosPerfilInput>;

  it('aceita só com o nome', async () => {
    await expect(validar({})).resolves.toMatchObject({ nome: 'Rita' });
  });

  it.each([
    ['telefone', '(31) 99999-0000', '31999990000'],
    ['telefone', '', null],
    ['apresentacao', ' Olá.\n\nAlugo há anos. ', 'Olá.\n\nAlugo há anos.'],
    ['apresentacao', '  ', null],
    ['apresentacao', 'a'.repeat(1000), 'a'.repeat(1000)],
    ['foto', null, null],
  ])('aceita %s = %j', async (campo, enviado, esperado) => {
    const dados = await validar({ [campo]: enviado });
    expect(dados[campo as keyof DadosPerfilInput]).toBe(esperado);
  });

  it.each([
    ['nome', ' '],
    ['telefone', '99990000'],
    ['apresentacao', 'a'.repeat(1001)],
    ['foto', 'abc'],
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
