import { TestBed } from '@angular/core/testing';
import { InteressesEnviados } from './interesses-enviados';

const CHAVE = 'aluguel.interesses-enviados';

describe('InteressesEnviados', () => {
  /** Um serviço novo, como depois de recarregar a página. */
  function abrirPagina(): InteressesEnviados {
    TestBed.resetTestingModule();
    return TestBed.inject(InteressesEnviados);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('lembra depois de recarregar, só do imóvel em que houve envio', () => {
    abrirPagina().incluir('a1');

    const servico = abrirPagina();
    expect(servico.inclui('a1')).toBe(true);
    expect(servico.inclui('b2')).toBe(false);
  });

  it('não perde o que outra aba guardou', () => {
    const servico = abrirPagina();
    localStorage.setItem(CHAVE, '["b2"]');
    servico.incluir('a1');

    expect(JSON.parse(localStorage.getItem(CHAVE)!).sort()).toEqual(['a1', 'b2']);
  });

  it.each(['{', '5', 'null'])('ignora conteúdo inválido: %s', (conteudo) => {
    localStorage.setItem(CHAVE, conteudo);

    expect(abrirPagina().inclui('a1')).toBe(false);
  });

  it('sem armazenamento no navegador, vale até recarregar', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const servico = abrirPagina();
    servico.incluir('a1');

    expect(servico.inclui('a1')).toBe(true);
    expect(abrirPagina().inclui('a1')).toBe(false);
  });
});
