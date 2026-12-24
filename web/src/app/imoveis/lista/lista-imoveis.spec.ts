import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { IMOVEL } from '../imovel.exemplo';
import { Imovel, SituacaoImovel } from '../imovel.model';
import { INATIVAR_IMOVEL, REATIVAR_IMOVEL } from '../imoveis.mutation';
import { MEUS_IMOVEIS } from '../imoveis.query';
import { ListaImoveis } from './lista-imoveis';

describe('ListaImoveis', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<ListaImoveis>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaImoveis, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(ListaImoveis);
    fixture.detectChanges();
  });

  afterEach(() => {
    try {
      api.verify();
    } finally {
      // Sem isto, um teste que falha aqui derruba os seguintes.
      TestBed.resetTestingModule();
    }
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const cartoes = () => tela().querySelectorAll('app-cartao-imovel').length;

  const botao = (rotulo: string) =>
    [...tela().querySelectorAll<HTMLElement>('button, a')].find(
      (elemento) => elemento.textContent!.trim() === rotulo,
    );

  /** Espera a tela chegar ao estado descrito. */
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  function clicar(rotulo: string): void {
    botao(rotulo)!.click();
    fixture.detectChanges();
  }

  /** Responde ao pedido de lista em aberto, conferindo qual situação foi pedida. */
  async function responderLista(situacao: SituacaoImovel, imoveis: Imovel[]): Promise<void> {
    await ate(() => {
      const pedido = api.expectOne(MEUS_IMOVEIS);
      expect(pedido.operation.variables).toEqual({ situacao });
      pedido.flushData({ meusImoveis: imoveis });
    });
    await ate(() => expect(texto()).not.toContain('Carregando'));
  }

  it('RN07, CA04, CA22: mostra os ativos com tipo, endereço, quartos, área e valor', async () => {
    expect(texto()).toContain('Carregando imóveis');
    await responderLista('ATIVO', [IMOVEL]);

    expect(texto()).toContain('Apartamento · São Paulo/SP');
    expect(texto()).toContain('Centro');
    expect(texto()).toContain('Rua São João, 10, Apto 2, CEP 01000-000');
    expect(texto()).toContain('2 quartos · 72,5 m²');
    expect(texto()).toContain('R$ 1.234,10');
  });

  it('mantém a ordem enviada pela API', async () => {
    await responderLista('ATIVO', [
      { ...IMOVEL, id: 'b', numero: '2' },
      { ...IMOVEL, id: 'a', numero: '1' },
    ]);
    expect(texto()).toMatch(/Rua São João, 2.*Rua São João, 1/);
  });

  it('CA16: lista vazia leva ao cadastro', async () => {
    await responderLista('ATIVO', []);

    expect(texto()).toContain('Nenhum imóvel ativo.');
    expect(botao('Cadastre um imóvel')!.getAttribute('href')).toBe('/meus-imoveis/novo');
  });

  it('RN21: leva aos candidatos e à edição de cada imóvel', async () => {
    await responderLista('ATIVO', [IMOVEL]);

    expect(botao('Candidatos')!.getAttribute('href')).toBe('/meus-imoveis/a1/candidatos');
    expect(botao('Editar')!.getAttribute('href')).toBe('/meus-imoveis/a1/editar');
  });

  it('RN08, RN10: mostra os inativos só com a opção de reativar', async () => {
    await responderLista('ATIVO', [IMOVEL]);
    clicar('Inativos');
    await responderLista('INATIVO', [{ ...IMOVEL, id: 'z9', ativo: false }]);

    expect(cartoes()).toBe(1);
    expect(botao('Reativar')).toBeDefined();
    expect(botao('Editar')).toBeUndefined();
    expect(botao('Inativar')).toBeUndefined();
    // A tela pública do inativo não existe, mas o dono continua vendo quem se candidatou.
    expect(botao('Candidatos')).toBeDefined();
    expect(tela().querySelector('a.foto')).toBeNull();
    expect(botao('Inativos')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('CA11: inativa só depois de confirmar e tira da lista', async () => {
    await responderLista('ATIVO', [IMOVEL, { ...IMOVEL, id: 'b2', numero: '20' }]);
    clicar('Inativar');
    api.expectNone(INATIVAR_IMOVEL);
    expect(texto()).toContain('Inativar este imóvel?');

    clicar('Confirmar');
    const pedido = api.expectOne(INATIVAR_IMOVEL);
    expect(pedido.operation.variables).toEqual({ id: 'a1' });
    pedido.flushData({ inativarImovel: { ...IMOVEL, ativo: false } });

    await ate(() => expect(cartoes()).toBe(1));
    expect(texto()).toContain('Imóvel inativado.');
    expect(texto()).toContain('Rua São João, 20');
  });

  it('CA12: cancelar mantém o imóvel ativo e não chama a API', async () => {
    await responderLista('ATIVO', [IMOVEL]);
    clicar('Inativar');
    clicar('Cancelar');

    api.expectNone(INATIVAR_IMOVEL);
    expect(texto()).not.toContain('Inativar este imóvel?');
    expect(cartoes()).toBe(1);
  });

  it('leva o foco para o Cancelar ao abrir a pergunta', async () => {
    document.body.append(tela());
    await responderLista('ATIVO', [IMOVEL]);
    clicar('Inativar');

    await ate(() => expect(document.activeElement).toBe(botao('Cancelar')));
  });

  it('CA14: reativa e tira da lista de inativos', async () => {
    await responderLista('ATIVO', []);
    clicar('Inativos');
    await responderLista('INATIVO', [{ ...IMOVEL, ativo: false }]);

    clicar('Reativar');
    api.expectOne(REATIVAR_IMOVEL).flushData({ reativarImovel: IMOVEL });

    await ate(() => expect(texto()).toContain('Nenhum imóvel inativo.'));
    expect(texto()).toContain('Imóvel reativado.');
  });

  it('não some com o imóvel se a lista foi trocada durante o envio', async () => {
    await responderLista('ATIVO', [IMOVEL]);
    clicar('Inativar');
    clicar('Confirmar');
    const pedido = api.expectOne(INATIVAR_IMOVEL);
    clicar('Inativos');
    await responderLista('INATIVO', [{ ...IMOVEL, ativo: false }]);
    pedido.flushData({ inativarImovel: { ...IMOVEL, ativo: false } });

    await ate(() => expect(texto()).toContain('Imóvel inativado.'));
    expect(cartoes()).toBe(1);
  });

  it('avisa quando a inativação falha e mantém o imóvel na lista', async () => {
    await responderLista('ATIVO', [IMOVEL]);
    clicar('Inativar');
    clicar('Confirmar');
    api.expectOne(INATIVAR_IMOVEL).networkError(new Error('sem conexão'));

    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
    expect(cartoes()).toBe(1);
  });

  it('permite tentar de novo quando a lista não carrega', async () => {
    await ate(() => api.expectOne(MEUS_IMOVEIS).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));

    clicar('Tentar de novo');
    await responderLista('ATIVO', [IMOVEL]);
    expect(cartoes()).toBe(1);
  });
});
