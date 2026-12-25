import { criarValidacao, DadosInvalidos } from '../../comum/validacao.js';
import { TipoImovel } from '../tipo-imovel.enum.js';
import { FiltrosImovelInput } from './filtros-imovel.input.js';

describe('FiltrosImovelInput', () => {
  const validacao = criarValidacao();
  const validar = (filtros: object): Promise<FiltrosImovelInput> =>
    validacao.transform(filtros, {
      type: 'body',
      metatype: FiltrosImovelInput,
    }) as Promise<FiltrosImovelInput>;

  async function camposRecusados(filtros: object) {
    const erro: unknown = await validar(filtros).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(DadosInvalidos);
    const { campos } = (erro as DadosInvalidos).getResponse() as {
      campos: { campo: string; mensagem: string }[];
    };
    return campos;
  }

  it.each([
    {},
    { cidade: 'São Paulo', uf: 'SP' },
    { cidade: 'São Paulo', uf: 'SP', bairro: 'Lapa' },
    { tipo: TipoImovel.CASA },
    { quartosMinimo: 0 },
    { precoMinimo: '0' },
    { precoMaximo: '9999999999.99' },
    { precoMinimo: '1980', precoMaximo: '1980.00' },
    // Como texto, "900" seria maior que "1000".
    { precoMinimo: '900', precoMaximo: '1000' },
    { cidade: null, uf: null, bairro: null, tipo: null, precoMinimo: null },
  ])('aceita %j', async (filtros) => {
    await expect(validar(filtros)).resolves.toEqual(filtros);
  });

  it('trata texto vazio como não informado', async () => {
    await expect(
      validar({ cidade: ' ', uf: '', bairro: '', precoMinimo: '' }),
    ).resolves.toEqual({
      cidade: null,
      uf: null,
      bairro: null,
      precoMinimo: null,
    });
  });

  it.each([
    ['cidade', { cidade: 'São Paulo' }],
    ['uf', { uf: 'SP' }],
    ['uf', { cidade: 'São Paulo', uf: 'XX' }],
    ['bairro', { bairro: 'Lapa' }],
    ['tipo', { tipo: 'CASTELO' }],
    ['quartosMinimo', { quartosMinimo: -1 }],
    ['precoMinimo', { precoMinimo: '-1' }],
    ['precoMinimo', { precoMinimo: '1.980,00' }],
    ['precoMinimo', { precoMinimo: 'abc', precoMaximo: '10' }],
    ['precoMaximo', { precoMaximo: '10.123' }],
    ['precoMaximo', { precoMaximo: '10000000000' }],
    ['precoMaximo', { precoMinimo: '1000.01', precoMaximo: '1000' }],
  ])('recusa %s em %j', async (campo, filtros) => {
    const campos = await camposRecusados(filtros);
    expect(campos.map((recusado) => recusado.campo)).toEqual([campo]);
  });

  it('CA08: explica que o máximo é menor que o mínimo', async () => {
    const [{ mensagem }] = await camposRecusados({
      precoMinimo: '2000',
      precoMaximo: '1000',
    });
    expect(mensagem).toBe('O preço máximo não pode ser menor que o mínimo');
  });
});
