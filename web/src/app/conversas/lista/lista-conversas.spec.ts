import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { Posicao } from '../../comum/paginacao/pagina';
import { emPagina } from '../../comum/paginacao/pagina.exemplo';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { conversa, recusa } from '../conversa.exemplo';
import { Conversa, CONVERSAS } from '../conversas.query';
import { ListaConversas } from './lista-conversas';

const RITA = conversa('c1', 'Rita');
const JOSE = conversa('c2', 'José');

describe('ListaConversas', () => {
  const proprietario = signal<Proprietario | null>(null);
  let api: ApolloTestingController;
  let navegador: RouterTestingHarness;

  beforeEach(async () => {
    vi.useFakeTimers();
    proprietario.set({ id: 'p1', nome: 'Pancho' });
    // O jsdom não rola a tela.
    Element.prototype.scrollIntoView = vi.fn();
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [
        provideRouter(
          [{ path: 'conversas', component: ListaConversas }],
          withComponentInputBinding(),
        ),
        { provide: SessaoService, useValue: { proprietario } },
      ],
    });
    api = TestBed.inject(ApolloTestingController);
    navegador = await RouterTestingHarness.create('/conversas');
  });
  afterEach(() => vi.useRealTimers());

  const tela = () => navegador.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const itens = () => [...tela().querySelectorAll('li a[href^="/conversas/"]')];
  const nomes = () => itens().map((item) => item.querySelector('.nome')!.textContent);
  const quantidade = () => tela().querySelector('[role=status]')!.textContent;
  const botao = (rotulo: string) =>
    [...tela().querySelectorAll('button')].find(
      (elemento) => elemento.textContent!.trim() === rotulo,
    )!;
  async function passar(ms: number): Promise<void> {
    navegador.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    navegador.detectChanges();
  }
  /** Responde à consulta em aberto e devolve a página pedida à API. */
  async function responder(lista: Conversa[], posicao: Partial<Posicao> = {}): Promise<number> {
    await passar(0);
    const pedido = api.expectOne(CONVERSAS);
    pedido.flushData({ conversas: emPagina(lista, posicao) });
    await passar(0);
    return pedido.operation.variables['pagina'] as number;
  }
  async function falhar(): Promise<void> {
    await passar(0);
    api.expectOne(CONVERSAS).networkError(new Error('sem conexão'));
    await passar(0);
  }

  it('CA21: mostra a pessoa, o imóvel, a última mensagem, a hora e as não lidas', async () => {
    expect(texto()).toContain('Carregando conversas...');
    await responder([
      conversa('c1', 'Rita', { naoLidas: 2 }),
      conversa('c2', 'José', {
        ultimaMensagem: { ...JOSE.ultimaMensagem, trecho: 'Até amanhã', minha: true },
      }),
      conversa('c3', 'Ana', { naoLidas: 100 }),
    ]);

    expect(itens().map((item) => item.getAttribute('href'))).toEqual([
      '/conversas/c1',
      '/conversas/c2',
      '/conversas/c3',
    ]);
    const partes = itens().map((item) => item.textContent!.replace(/\s+/g, ' ').trim());
    expect(partes[0]).toMatch(/Rita ?Casa em Campeche ?Aceita gato\? ?24\/12\/2026.* 2 não lidas/);
    expect(partes[1]).toMatch(/José ?Casa em Campeche ?Você: Até amanhã ?24\/12\/2026/);
    expect(partes[1]).not.toContain('não lida');
    expect(partes[2]).toContain('99+ não lidas');
    expect(itens().map((item) => item.className)).toEqual(['nao-lida', '', 'nao-lida']);
    expect(quantidade()).toBe('3 conversas');
  });

  it('CA21: muda de página pelo endereço, com a atual na tela até a outra chegar', async () => {
    await responder([RITA], { total: 12, paginas: 2 });
    expect(quantidade()).toBe('12 conversas · página 1 de 2');

    botao('Próxima').click();
    await passar(0);
    expect(TestBed.inject(Router).url).toBe('/conversas?pagina=2');
    expect(nomes()).toEqual(['Rita']);
    expect(tela().querySelector('ul')!.getAttribute('aria-busy')).toBe('true');
    expect(await responder([JOSE], { total: 12, pagina: 2, paginas: 2 })).toBe(2);
    expect(nomes()).toEqual(['José']);
    expect(document.activeElement).toBe(tela().querySelector('[role=status]'));
  });

  it('CA21: com a lista aberta, a que recebe mensagem vai para o topo com a marca', async () => {
    await responder([conversa('c2', 'José', { naoLidas: 1 }), RITA]);
    await passar(4999);
    api.expectNone(CONVERSAS);
    await passar(1);
    expect(nomes()).toEqual(['José', 'Rita']);
    expect(tela().querySelector('ul')!.getAttribute('aria-busy')).toBe('false');

    // A outra foi lida: o total de não lidas continua o mesmo.
    await responder([conversa('c1', 'Rita', { naoLidas: 1 }), JOSE]);
    expect(nomes()).toEqual(['Rita', 'José']);
    expect(itens()[0].textContent).toContain('1 não lida');
    expect(itens()[1].textContent).not.toContain('não lida');
  });

  it('depois de mudar de página, atualiza só a que está aberta, uma consulta por vez', async () => {
    await responder([RITA], { total: 12, paginas: 2 });
    botao('Próxima').click();
    await responder([JOSE], { total: 12, pagina: 2, paginas: 2 });

    // `responder` falharia se houvesse mais de uma consulta em aberto.
    await passar(12_000);
    expect(await responder([JOSE], { total: 12, pagina: 2, paginas: 2 })).toBe(2);
    await passar(5000);
    expect(await responder([JOSE], { total: 12, pagina: 2, paginas: 2 })).toBe(2);
  });

  it('CA23: a falha da atualização não aparece, e ela é repetida', async () => {
    await responder([RITA]);
    await passar(5000);
    await falhar();
    expect(nomes()).toEqual(['Rita']);
    expect(texto()).not.toContain('Não foi possível');

    await passar(5000);
    await responder([JOSE, RITA]);
    expect(nomes()).toEqual(['José', 'Rita']);
  });

  it('quando a sessão acaba, a lista fica como está e não consulta mais', async () => {
    await responder([RITA]);
    await passar(5000);
    const pedido = api.expectOne(CONVERSAS);
    // É o que diz ao link do Apollo para não ir ao login.
    expect(pedido.operation.getContext()['emSegundoPlano']).toBe(true);
    pedido.flush(recusa('NAO_AUTENTICADO', 'Entre para continuar.'));
    proprietario.set(null);
    await passar(60_000);

    api.expectNone(CONVERSAS);
    expect(nomes()).toEqual(['Rita']);
  });

  it('CA22: sem conversas, diz isso e leva aos imóveis', async () => {
    await responder([]);

    expect(texto()).toContain('Nenhuma conversa ainda.');
    expect(tela().querySelector('.vazio a')!.getAttribute('href')).toBe('/imoveis');
    expect(quantidade()).toBe('');
  });

  it('CA23: se não carregar, avisa e oferece tentar de novo', async () => {
    await falhar();
    expect(tela().querySelector('[role=alert]')!.textContent).toBe(
      'Não foi possível carregar as conversas.',
    );

    botao('Tentar de novo').click();
    await responder([RITA]);
    expect(nomes()).toEqual(['Rita']);
    expect(tela().querySelector('[role=alert]')).toBeNull();
  });
});
