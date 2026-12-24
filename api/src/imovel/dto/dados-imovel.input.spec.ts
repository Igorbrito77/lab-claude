import { randomUUID } from 'node:crypto';
import { criarValidacao, DadosInvalidos } from '../../comum/validacao.js';
import { TipoImovel } from '../tipo-imovel.enum.js';
import { DadosImovelInput } from './dados-imovel.input.js';

const FOTO = '3f0c9f0a-6d0e-4c53-9d7a-0a4f1c1b7e11';
/** Ids diferentes entre si. */
const fotos = (quantas: number) =>
  Array.from({ length: quantas }, () => randomUUID());

describe('DadosImovelInput', () => {
  const validos = {
    tipo: TipoImovel.CASA,
    cep: '01000000',
    logradouro: 'Rua São João',
    numero: '10',
    bairro: 'Centro',
    cidade: 'São Paulo',
    uf: 'SP',
    valorAluguel: '1234.10',
    fotos: [FOTO],
  };
  const validacao = criarValidacao();

  const validar = (mudanca: object): Promise<DadosImovelInput> =>
    validacao.transform(
      { ...validos, ...mudanca },
      { type: 'body', metatype: DadosImovelInput },
    ) as Promise<DadosImovelInput>;

  async function camposRecusados(mudanca: object): Promise<string[]> {
    const erro: unknown = await validar(mudanca).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(DadosInvalidos);
    const { campos } = (erro as DadosInvalidos).getResponse() as {
      campos: { campo: string }[];
    };
    return campos.map(({ campo }) => campo);
  }

  it('aceita só com os campos obrigatórios', async () => {
    await expect(validar({})).resolves.toMatchObject(validos);
  });

  it.each([
    ['cep', '01000-000', '01000000'],
    ['cep', ' 01000000 ', '01000000'],
    ['logradouro', '  Rua A ', 'Rua A'],
    ['logradouro', 'a'.repeat(150), 'a'.repeat(150)],
    ['numero', 'S/N', 'S/N'],
    ['numero', '123A', '123A'],
    ['complemento', '   ', null],
    ['complemento', null, null],
    ['uf', 'TO', 'TO'],
    ['valorAluguel', '0.01', '0.01'],
    ['valorAluguel', '1500', '1500'],
    ['valorAluguel', '9999999999.99', '9999999999.99'],
    ['quartos', 0, 0],
    ['quartos', null, null],
    ['areaM2', '72.5', '72.5'],
    ['areaM2', '', null],
    ['descricao', 'a'.repeat(1000), 'a'.repeat(1000)],
  ])('aceita %s = %j', async (campo, enviado, esperado) => {
    const dados = await validar({ [campo]: enviado });
    expect(dados[campo as keyof DadosImovelInput]).toBe(esperado);
  });

  it.each([
    ['cep', '0100000'],
    ['cep', '010000000'],
    ['cep', '0100-0000'],
    ['cep', 'abcdefgh'],
    ['logradouro', ''],
    ['logradouro', '   '],
    ['logradouro', 'a'.repeat(151)],
    ['numero', ' '],
    ['numero', '12345678901'],
    ['complemento', 'a'.repeat(61)],
    ['bairro', ' '],
    ['bairro', 'a'.repeat(81)],
    ['cidade', ' '],
    ['cidade', 'a'.repeat(81)],
    ['uf', 'XX'],
    ['uf', ''],
    ['valorAluguel', ''],
    ['valorAluguel', '0'],
    ['valorAluguel', '0.00'],
    ['valorAluguel', '-10'],
    ['valorAluguel', '10.123'],
    ['valorAluguel', '1234,10'],
    ['valorAluguel', '1e3'],
    ['valorAluguel', '10000000000'],
    ['quartos', -1],
    ['areaM2', '0'],
    ['areaM2', '10.123'],
    ['areaM2', '100000000'],
    ['descricao', 'a'.repeat(1001)],
    ['fotos', fotos(11)],
    ['fotos', [FOTO, FOTO]],
    ['fotos', ['../../etc/passwd']],
  ])('recusa %s = %j', async (campo, enviado) => {
    await expect(camposRecusados({ [campo]: enviado })).resolves.toEqual([
      campo,
    ]);
  });

  it.each([0, 1, 10])('aceita %i fotos', async (quantas) => {
    const lista = fotos(quantas);
    expect((await validar({ fotos: lista })).fotos).toEqual(lista);
  });

  it('informa todos os campos com problema de uma vez', async () => {
    await expect(
      camposRecusados({ cep: '1', cidade: ' ', valorAluguel: '0' }),
    ).resolves.toEqual(['cep', 'cidade', 'valorAluguel']);
  });
});
