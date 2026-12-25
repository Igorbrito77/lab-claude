import { TextoObrigatorio, TextoOpcional } from './campos.js';
import { criarValidacao, DadosInvalidos } from './validacao.js';

class Dados {
  @TextoObrigatorio(4)
  nome!: string;

  @TextoOpcional(4)
  apelido?: string | null;
}

describe('campos de texto', () => {
  const validar = (dados: object) =>
    criarValidacao().transform(dados, { type: 'body', metatype: Dados });

  async function recusados(dados: object) {
    const erro: unknown = await validar(dados).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(DadosInvalidos);
    return (erro as DadosInvalidos).getResponse();
  }

  it.each([
    ['letras', 'abcd'],
    ['letras com espaços nas pontas', ' abcd '],
    ['emojis de duas unidades no JavaScript', '🏠🏠🏠🏠'],
    ['emojis com o caractere invisível', '❤️❤️'],
  ])('aceita até o limite: %s', async (_, nome) => {
    await expect(validar({ nome, apelido: nome })).resolves.toEqual({
      nome: nome.trim(),
      apelido: nome.trim(),
    });
  });

  it.each([
    ['letras', 'abcde'],
    ['emojis de duas unidades no JavaScript', '🏠🏠🏠🏠🏠'],
    // São 3 na tela e 6 para o banco, que recusaria a gravação.
    ['emojis com o caractere invisível', '❤️❤️❤️'],
  ])('recusa o que o banco recusaria: %s', async (_, texto) => {
    const mensagem = 'Use até 4 caracteres';
    expect(await recusados({ nome: texto, apelido: texto })).toMatchObject({
      codigo: 'DADOS_INVALIDOS',
      campos: [
        { campo: 'nome', mensagem },
        { campo: 'apelido', mensagem },
      ],
    });
  });

  it('só espaços é vazio: o obrigatório recusa e o opcional vira nulo', async () => {
    expect(await recusados({ nome: ' ' })).toMatchObject({
      campos: [{ campo: 'nome', mensagem: 'Campo obrigatório' }],
    });
    await expect(validar({ nome: 'a', apelido: ' ' })).resolves.toEqual({
      nome: 'a',
      apelido: null,
    });
  });
});
