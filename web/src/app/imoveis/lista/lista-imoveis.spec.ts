import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CANDIDATOS_POR_IMOVEL } from '../../candidatos/candidatos.query';
import { Filtros } from '../../comum/filtros/filtros-da-url';
import { Posicao } from '../../comum/paginacao/pagina';
import { emPagina } from '../../comum/paginacao/pagina.exemplo';
import { IMOVEL } from '../imovel.exemplo';
import { Imovel, Municipio, SituacaoImovel } from '../imovel.model';
import { INATIVAR_IMOVEL, REATIVAR_IMOVEL } from '../imoveis.mutation';
import { MEUS_IMOVEIS, MEUS_MUNICIPIOS } from '../imoveis.query';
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
      // Toda lista aberta pede também os municípios e a contagem. Só os testes delas respondem.
      api.match(MEUS_MUNICIPIOS);
      api.match(CANDIDATOS_POR_IMOVEL);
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

  /** Responde ao pedido de lista em aberto, conferindo a situação, os filtros e a página pedidos. */
  async function responderLista(
    situacao: SituacaoImovel,
    imoveis: Imovel[],
    filtros: Filtros = {},
    posicao: Partial<Posicao> = {},
    pedida = posicao.pagina ?? 1,
  ): Promise<void> {
    await ate(() => {
      const pedido = api.expectOne(MEUS_IMOVEIS);
      expect(pedido.operation.variables).toEqual({ situacao, filtros, pagina: pedida });
      pedido.flushData({ meusImoveis: emPagina(imoveis, posicao) });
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

    // CA09 da 007
    expect(botao('Candidatos')!.getAttribute('href')).toBe('/candidatos?imovel=a1');
    expect(botao('Editar')!.getAttribute('href')).toBe('/meus-imoveis/a1/editar');
  });

  describe('quantidade de candidatos (spec 007)', () => {
    const botoes = () =>
      [...tela().querySelectorAll('a[href^="/candidatos"]')].map((botao) =>
        botao.textContent!.replace(/\s+/g, ' ').trim(),
      );

    it('CA12: mostra o total e os novos de cada imóvel, e nada no que não tem candidato', async () => {
      const outros = ['b2', 'c3'].map((id) => ({ ...IMOVEL, id }));
      await responderLista('ATIVO', [IMOVEL, ...outros]);
      expect(botoes()).toEqual(['Candidatos', 'Candidatos', 'Candidatos']);

      const contagem = { __typename: 'QuantidadeDeCandidatos' };
      api.expectOne(CANDIDATOS_POR_IMOVEL).flushData({
        candidatosPorImovel: [
          { ...contagem, imovelId: 'a1', total: 2, novos: 1 },
          { ...contagem, imovelId: 'c3', total: 5, novos: 0 },
        ],
      });
      await ate(() =>
        expect(botoes()).toEqual(['Candidatos (2) 1 novo', 'Candidatos', 'Candidatos (5)']),
      );
    });

    it('RN17: se a contagem falhar, a lista continua funcionando', async () => {
      await responderLista('ATIVO', [IMOVEL]);
      api.expectOne(CANDIDATOS_POR_IMOVEL).networkError(new Error('sem conexão'));
      api.expectOne(MEUS_MUNICIPIOS).flushData({ meusMunicipios: [] });
      await fixture.whenStable();
      fixture.detectChanges();

      expect(botoes()).toEqual(['Candidatos']);
      expect(tela().querySelector('[role="alert"]')).toBeNull();
    });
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
    await responderLista('ATIVO', [{ ...IMOVEL, id: 'b2', numero: '20' }]);
    expect(cartoes()).toBe(1);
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
    await responderLista('INATIVO', []);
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

  const endereco = () => decodeURIComponent(TestBed.inject(Router).url);

  /** Abre a tela já com filtros ou página no endereço, como quem recarrega ou volta. */
  async function reabrir(consulta: string): Promise<void> {
    api.match(MEUS_IMOVEIS);
    api.match(MEUS_MUNICIPIOS);
    fixture.destroy();
    await TestBed.inject(Router).navigateByUrl(consulta);
    fixture = TestBed.createComponent(ListaImoveis);
    fixture.detectChanges();
  }

  describe('páginas (spec 008)', () => {
    const resumo = () => tela().querySelector('app-filtros-imoveis [role=status]')!;
    const numerados = (primeiro: number, quantidade: number) =>
      Array.from({ length: quantidade }, (_, indice) => ({
        ...IMOVEL,
        id: `n${primeiro + indice}`,
        numero: String(primeiro + indice),
      }));
    const DUAS = { total: 17, paginas: 2 };

    async function inativarPrimeiro(id: string): Promise<void> {
      clicar('Inativar');
      clicar('Confirmar');
      const pedido = api.expectOne(INATIVAR_IMOVEL);
      expect(pedido.operation.variables).toEqual({ id });
      pedido.flushData({ inativarImovel: { ...IMOVEL, id, ativo: false } });
    }

    beforeEach(() => {
      // O jsdom não tem rolagem.
      Element.prototype.scrollIntoView = vi.fn<() => void>();
    });

    it('CA07: ao inativar na página 1, o cartão sai na hora e o seguinte ocupa a vaga', async () => {
      await responderLista('ATIVO', numerados(1, 16), {}, DUAS);
      expect(resumo().textContent).toBe('17 imóveis encontrados · página 1 de 2');
      await inativarPrimeiro('n1');

      await ate(() => expect(cartoes()).toBe(15));
      await responderLista('ATIVO', numerados(2, 16), {}, { total: 16 });
      await ate(() => expect(cartoes()).toBe(16));
      expect(texto()).toContain('Rua São João, 17');
      expect(resumo().textContent).toBe('16 imóveis encontrados');
    });

    it('CA07: ao inativar o único da página 2, volta a mostrar a 1', async () => {
      await reabrir('/?pagina=2');
      await responderLista('ATIVO', numerados(17, 1), {}, { ...DUAS, pagina: 2 });
      await inativarPrimeiro('n17');

      // Nem por um instante diz que não há imóvel.
      await ate(() => expect(texto()).toContain('Imóvel inativado.'));
      expect(texto()).toContain('Carregando imóveis');
      expect(texto()).not.toContain('Nenhum imóvel');
      await responderLista('ATIVO', numerados(1, 16), {}, { total: 16 }, 2);
      await responderLista('ATIVO', numerados(1, 16));
      await ate(() => expect(endereco()).toBe('/'));
      expect(cartoes()).toBe(16);
    });

    it('CA04 e CA05: "Inativos" volta à página 1, e editar guarda a página', async () => {
      await reabrir('/?pagina=2');
      await responderLista('ATIVO', numerados(17, 1), {}, { ...DUAS, pagina: 2 });
      expect(botao('Editar')!.getAttribute('href')).toBe('/meus-imoveis/n17/editar?pagina=2');

      clicar('Inativos');
      await responderLista('INATIVO', []);
      await ate(() => expect(endereco()).toBe('/?situacao=INATIVO'));
    });

    it('CA15: falha ao mudar de página avisa, e tentar de novo mantém a página e o filtro', async () => {
      const filtros: Filtros = { tipo: 'APARTAMENTO' };
      await reabrir('/?tipo=APARTAMENTO');
      await responderLista('ATIVO', numerados(1, 16), filtros, DUAS);
      clicar('Próxima');
      await ate(() => api.expectOne(MEUS_IMOVEIS).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));

      clicar('Tentar de novo');
      await responderLista('ATIVO', numerados(17, 1), filtros, { ...DUAS, pagina: 2 });
      await ate(() => expect(resumo().textContent).toContain('página 2 de 2'));
      expect(endereco()).toBe('/?tipo=APARTAMENTO&pagina=2');
    });

    it('mudar de página fecha a pergunta de inativação', async () => {
      await responderLista('ATIVO', numerados(1, 16), {}, DUAS);
      clicar('Inativar');
      clicar('Próxima');
      await responderLista('ATIVO', numerados(17, 1), {}, { ...DUAS, pagina: 2 });
      await ate(() => expect(cartoes()).toBe(1));
      expect(texto()).not.toContain('Inativar este imóvel?');
    });
  });

  describe('filtros (spec 005)', () => {
    const SP: Municipio = { cidade: 'São Paulo', uf: 'SP', bairros: ['Centro'] };
    const RIO: Municipio = { cidade: 'Rio de Janeiro', uf: 'RJ', bairros: ['Lapa'] };

    const responderMunicipios = (situacao: SituacaoImovel, municipios: Municipio[]) =>
      ate(() => {
        const pedido = api.expectOne(MEUS_MUNICIPIOS);
        expect(pedido.operation.variables).toEqual({ situacao });
        pedido.flushData({ meusMunicipios: municipios });
      });

    const select = (rotulo: string) =>
      [...tela().querySelectorAll('label')]
        .find((label) => label.querySelector('.rotulo')!.textContent === rotulo)!
        .querySelector('select')!;
    const opcoes = (rotulo: string) =>
      [...select(rotulo).options].map((opcao) => opcao.text.trim());

    function escolher(rotulo: string, valor: string): void {
      select(rotulo).value = valor;
      select(rotulo).dispatchEvent(new Event('input', { bubbles: true }));
      select(rotulo).dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
    }

    it('RN20: filtra e mostra quantos encontrou', async () => {
      await responderLista('ATIVO', [IMOVEL, { ...IMOVEL, id: 'b2', tipo: 'CASA' }]);
      expect(texto()).toContain('2 imóveis encontrados');

      escolher('Tipo', 'CASA');
      await responderLista('ATIVO', [{ ...IMOVEL, id: 'b2', tipo: 'CASA' }], { tipo: 'CASA' });
      await ate(() => expect(texto()).toContain('1 imóvel encontrado'));
      expect(endereco()).toBe('/?tipo=CASA');
    });

    it('CA17: trocar a situação e recarregar mantêm o filtro', async () => {
      await reabrir('/?tipo=APARTAMENTO');
      await responderLista('ATIVO', [IMOVEL], { tipo: 'APARTAMENTO' });
      await responderMunicipios('ATIVO', [SP]);

      clicar('Inativos');
      // Os cartões dos ativos não ficam na tela com as ações deles.
      await ate(() => expect(texto()).toContain('Carregando'));
      expect(cartoes()).toBe(0);
      await responderLista('INATIVO', [{ ...IMOVEL, ativo: false }], { tipo: 'APARTAMENTO' });
      await responderMunicipios('INATIVO', [RIO]);
      await ate(() => expect(opcoes('Município')).toEqual(['Todos', 'Rio de Janeiro/RJ']));
      expect(endereco()).toBe('/?tipo=APARTAMENTO&situacao=INATIVO');

      await reabrir(TestBed.inject(Router).url);
      await responderLista('INATIVO', [], { tipo: 'APARTAMENTO' });
      expect(botao('Inativos')!.getAttribute('aria-pressed')).toBe('true');
      expect(select('Tipo').value).toBe('APARTAMENTO');
      expect(texto()).toContain('Nenhum imóvel atende aos filtros');
      expect(texto()).not.toContain('Nenhum imóvel inativo');

      clicar('Ativos');
      await responderLista('ATIVO', [IMOVEL], { tipo: 'APARTAMENTO' });
      expect(endereco()).toBe('/?tipo=APARTAMENTO');
    });

    it('CA18: só editar leva os filtros; candidatos, cadastrar e a tela pública, não', async () => {
      await reabrir('/?tipo=APARTAMENTO');
      await responderLista('ATIVO', [IMOVEL], { tipo: 'APARTAMENTO' });

      const href = (rotulo: string) => botao(rotulo)!.getAttribute('href');
      expect(href('Editar')).toBe('/meus-imoveis/a1/editar?tipo=APARTAMENTO');
      expect(href('Candidatos')).toBe('/candidatos?imovel=a1');
      expect(href('Cadastrar imóvel')).toBe('/meus-imoveis/novo');
      expect(tela().querySelector('a.foto')!.getAttribute('href')).toBe('/imoveis/a1');
    });

    it('CA19: inativar o único do município esvazia a lista e atualiza as opções', async () => {
      const filtros = { cidade: 'São Paulo', uf: 'SP' };
      await reabrir('/?cidade=São Paulo&uf=SP');
      await responderLista('ATIVO', [IMOVEL], filtros);
      await responderMunicipios('ATIVO', [RIO, SP]);

      clicar('Inativar');
      clicar('Confirmar');
      api.expectOne(INATIVAR_IMOVEL).flushData({ inativarImovel: { ...IMOVEL, ativo: false } });
      await responderMunicipios('ATIVO', [RIO]);
      await ate(() => expect(texto()).toContain('Nenhum imóvel atende aos filtros'));
      expect(texto()).toContain('Imóvel inativado.');
      await responderLista('ATIVO', [], filtros);

      clicar('Limpar filtros');
      await responderLista('ATIVO', [{ ...IMOVEL, id: 'rio' }]);
      await ate(() => expect(opcoes('Município')).toEqual(['Todos', 'Rio de Janeiro/RJ']));
    });

    it('filtro trocado durante a inativação não trava a lista nem traz o imóvel de volta', async () => {
      await responderLista('ATIVO', [IMOVEL, { ...IMOVEL, id: 'b2' }]);
      clicar('Inativar');
      clicar('Confirmar');
      const inativacao = api.expectOne(INATIVAR_IMOVEL);
      escolher('Tipo', 'APARTAMENTO');
      // A resposta deste pedido foi montada antes da inativação.
      await ate(() => expect(api.match(MEUS_IMOVEIS)).toHaveLength(1));
      inativacao.flushData({ inativarImovel: { ...IMOVEL, ativo: false } });

      await responderLista('ATIVO', [{ ...IMOVEL, id: 'b2' }], { tipo: 'APARTAMENTO' });
      await ate(() => expect(texto()).toContain('1 imóvel encontrado'));
      expect(cartoes()).toBe(1);
    });
  });
});
