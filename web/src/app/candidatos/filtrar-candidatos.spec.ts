import { APARTAMENTO, CASA, JOSE, RITA, RITA_NO_APARTAMENTO } from './candidato.exemplo';
import { descreverOpcao, filtrarCandidatos, listarImoveis } from './filtrar-candidatos';

const TODOS = { imovel: '', soNovos: false, busca: '' };
const CANDIDATOS = [RITA, JOSE, RITA_NO_APARTAMENTO];

describe('filtrarCandidatos', () => {
  it('sem filtro, mantém todos na mesma ordem', () => {
    expect(filtrarCandidatos(CANDIDATOS, TODOS)).toEqual(CANDIDATOS);
  });

  it('RN06: só os do imóvel', () => {
    expect(filtrarCandidatos(CANDIDATOS, { ...TODOS, imovel: CASA.id })).toEqual([RITA, JOSE]);
  });

  it('RN08: só os novos', () => {
    const novo = { ...JOSE, lido: false };
    expect(filtrarCandidatos([RITA, novo], { ...TODOS, soNovos: true })).toEqual([novo]);
  });

  it.each([
    ['sem acento', 'jose', [JOSE]],
    ['com acento e maiúscula', 'JOSÉ', [JOSE]],
    ['parte do e-mail', 'RITA@', [RITA, RITA_NO_APARTAMENTO]],
    ['nome completo, com espaços sobrando', '  rita   lima ', [RITA, RITA_NO_APARTAMENTO]],
    ['só espaços', '   ', CANDIDATOS],
    ['o que ninguém tem', 'xyz', []],
    ['mensagem não conta', 'gato', []],
  ])('RN09: busca %s', (_caso, busca, esperados) => {
    expect(filtrarCandidatos(CANDIDATOS, { ...TODOS, busca })).toEqual(esperados);
  });

  it('RN10: precisa atender a todos os filtros', () => {
    const filtros = { imovel: CASA.id, soNovos: true, busca: 'rita' };
    const nova = { ...RITA, lido: false };

    expect(filtrarCandidatos(CANDIDATOS, filtros)).toEqual([]);
    expect(filtrarCandidatos([nova, JOSE, RITA_NO_APARTAMENTO], filtros)).toEqual([nova]);
  });
});

describe('listarImoveis', () => {
  it('RN07: cada imóvel com candidato aparece uma vez, em ordem alfabética', () => {
    expect(listarImoveis(CANDIDATOS)).toEqual([APARTAMENTO, CASA]);
    expect(listarImoveis([])).toEqual([]);
  });

  it('RN07: o número do endereço entra na ordem como número', () => {
    const [nove, dez] = ['9', '10'].map((numero) => ({ ...CASA, id: numero, numero }));
    const candidatos = [dez, nove].map((imovel) => ({ ...RITA, imovel }));

    expect(listarImoveis(candidatos)).toEqual([nove, dez]);
  });
});

it('RN07: a opção traz o endereço e avisa que o imóvel está inativo', () => {
  expect(descreverOpcao(CASA)).toBe('Casa em Campeche · Rua das Gaivotas, 10, Florianópolis/SC');
  expect(descreverOpcao(APARTAMENTO)).toBe(
    'Apartamento em Bela Vista · Avenida Paulista, 900, Apto 31, São Paulo/SP (inativo)',
  );
});
