import { APARTAMENTO, CASA } from './candidato.exemplo';
import { descreverOpcao, montarOpcoes } from './opcoes-de-imovel';

describe('montarOpcoes', () => {
  const ids = (opcoes: { id: string }[]) => opcoes.map(({ id }) => id);

  it('RN07: em ordem alfabética', () => {
    expect(ids(montarOpcoes([CASA, APARTAMENTO]))).toEqual(['apartamento', 'casa']);
    expect(montarOpcoes([])).toEqual([]);
  });

  it('RN07: o número do endereço entra na ordem como número', () => {
    const [nove, dez] = ['9', '10'].map((numero) => ({ ...CASA, id: numero, numero }));
    expect(ids(montarOpcoes([dez, nove]))).toEqual(['9', '10']);
  });
});

it('RN07: a opção traz o endereço e avisa que o imóvel está inativo', () => {
  expect(descreverOpcao(CASA)).toBe('Casa em Campeche · Rua das Gaivotas, 10, Florianópolis/SC');
  expect(descreverOpcao(APARTAMENTO)).toBe(
    'Apartamento em Bela Vista · Avenida Paulista, 900, Apto 31, São Paulo/SP (inativo)',
  );
});
