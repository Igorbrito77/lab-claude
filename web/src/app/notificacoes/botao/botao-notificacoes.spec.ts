import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CONTAGENS } from '../../contagens/contagens.query';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { MARCAR_COMO_LIDAS } from '../notificacoes.mutation';
import { Notificacao, NOTIFICACOES } from '../notificacoes.query';
import { NotificacoesService } from '../notificacoes.service';
import { BotaoNotificacoes } from './botao-notificacoes';

const PANCHO: Proprietario = { id: 'p1', nome: 'Pancho' };
const RITA: Notificacao & { __typename: 'Notificacao' } = {
  __typename: 'Notificacao',
  id: 'c1',
  imovelId: 'a1',
  nome: 'Rita',
  tipo: 'APARTAMENTO',
  bairro: 'Centro',
  criadaEm: '2026-12-24T15:30:00.000Z',
  lida: false,
};
const CAIO = { ...RITA, id: 'c2', imovelId: 'b2', nome: 'Caio', bairro: 'Lapa', lida: true };

@Component({ template: 'tela qualquer' })
class Tela {}

describe('BotaoNotificacoes', () => {
  const proprietario = signal<Proprietario | null>(null);
  let api: ApolloTestingController;
  let fixture: ComponentFixture<BotaoNotificacoes>;
  let escondida: boolean;

  beforeEach(async () => {
    vi.useFakeTimers();
    escondida = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => escondida);
    proprietario.set(PANCHO);
    TestBed.configureTestingModule({
      imports: [BotaoNotificacoes, ApolloTestingModule],
      providers: [
        { provide: SessaoService, useValue: { proprietario } },
        provideRouter([{ path: '**', component: Tela }]),
      ],
    });
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(BotaoNotificacoes);
    await passar(0);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const contador = () => tela().querySelector('app-contador:not([hidden])')?.textContent;
  async function passar(ms: number): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }
  async function responder(notificacoesNaoLidas: number): Promise<void> {
    api.expectOne(CONTAGENS).flushData({ notificacoesNaoLidas, mensagensNaoLidas: 0 });
    await passar(0);
  }
  async function mostrarAba(visivel: boolean): Promise<void> {
    escondida = !visivel;
    document.dispatchEvent(new Event('visibilitychange'));
    await passar(0);
  }

  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const lista = () => tela().querySelector('section');
  const links = () => [...tela().querySelectorAll<HTMLAnchorElement>('section li a')];
  async function clicar(elemento: HTMLElement): Promise<void> {
    elemento.click();
    await passar(0);
  }
  const abrir = () => clicar(tela().querySelector('button')!);
  async function responderLista(
    notificacoes: Notificacao[],
    notificacoesNaoLidas: number,
  ): Promise<void> {
    api.expectOne(NOTIFICACOES).flushData({ notificacoes, notificacoesNaoLidas });
    await passar(0);
  }

  it('CA03: mostra quantas são, "99+" acima de 99, e nenhum número sem não lidas', async () => {
    await responder(0);
    expect(contador()).toBeUndefined();
    expect(tela().querySelector('button')!.ariaLabel).toBe('Notificações');

    for (const [quantas, mostrado] of [
      [3, '3'],
      [99, '99'],
      [100, '99+'],
    ] as const) {
      await passar(5000);
      await responder(quantas);
      expect(contador()).toBe(mostrado);
      expect(tela().querySelector('button')!.ariaLabel).toBe(
        `Notificações (${mostrado} não lidas)`,
      );
    }
  });

  it('CA04: o número muda em até 10 segundos, sem recarregar', async () => {
    await responder(0);
    await passar(4999);
    api.expectNone(CONTAGENS);
    await passar(1);
    await responder(1);

    expect(contador()).toBe('1');
    expect(tela().querySelector('button')!.ariaLabel).toBe('Notificações (1 não lida)');
  });

  it('CA14: a falha não aparece, mantém o número e não impede a próxima verificação', async () => {
    await responder(2);
    await passar(5000);
    api.expectOne(CONTAGENS).networkError(new Error('sem conexão'));
    await passar(0);
    expect(contador()).toBe('2');
    expect(tela().textContent!.trim()).toBe('2');

    await passar(5000);
    await responder(3);
    expect(contador()).toBe('3');
  });

  it('CA14: um pedido sem resposta é abandonado, e não há dois ao mesmo tempo', async () => {
    await responder(2);
    await passar(5000);
    api.expectOne(CONTAGENS);
    await passar(5000);
    api.expectNone(CONTAGENS);

    await passar(10_000);
    await responder(3);
    expect(contador()).toBe('3');
  });

  it('aba escondida não consulta, e volta a consultar ao aparecer', async () => {
    await responder(0);
    await mostrarAba(false);
    await passar(60_000);
    api.expectNone(CONTAGENS);

    await mostrarAba(true);
    await responder(4);
    expect(contador()).toBe('4');
  });

  it('CA15: sem login para de consultar e esquece o número da conta', async () => {
    await responder(5);
    proprietario.set(null);
    await passar(60_000);
    api.expectNone(CONTAGENS);

    proprietario.set({ id: 'p2', nome: 'Beto' });
    await passar(0);
    expect(contador()).toBeUndefined();
    await responder(1);
    expect(contador()).toBe('1');
  });

  it('CA06: mostra a lista na ordem da API, com as não lidas em destaque, sem marcar nada', async () => {
    await responder(1);
    await abrir();
    expect(texto()).toContain('Carregando notificações...');
    await responderLista([RITA, CAIO], 1);

    expect(links().map((link) => link.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringMatching(/^R ?Não lida\. ?Rita quer alugar ?Apartamento, Centro ?24\/12\/2026/),
      expect.stringMatching(/^C ?Caio quer alugar ?Apartamento, Lapa ?24\/12\/2026/),
    ]);
    expect(links().map((link) => link.className)).toEqual(['nao-lida', '']);
    expect(lista()!.querySelector('.etiqueta')!.textContent).toBe('1 não lida');
    expect(contador()).toBe('1');
    api.expectNone(MARCAR_COMO_LIDAS);
  });

  it('abrir a lista também atualiza o número, e abrir de novo busca de novo', async () => {
    await responder(0);
    await abrir();
    await responderLista([RITA], 1);
    expect(contador()).toBe('1');

    await abrir();
    expect(lista()).toBeNull();
    await abrir();
    await responderLista([{ ...RITA, nome: 'Davi' }], 1);
    expect(texto()).toContain('Davi');
  });

  it('CA07: avisa quando não há nenhuma', async () => {
    await abrir();
    await responderLista([], 0);
    expect(texto()).toContain('Nenhuma notificação ainda.');
    expect(lista()!.querySelector('a, .etiqueta')).toBeNull();
  });

  it('a de hoje mostra só a hora, e a lista leva a todos os candidatos', async () => {
    vi.setSystemTime(new Date(2026, 11, 24, 18, 0));
    await abrir();
    await responderLista(
      [{ ...RITA, criadaEm: new Date(2026, 11, 24, 9, 5).toISOString() }, CAIO],
      1,
    );
    expect(links()[0].querySelector('time')!.textContent).toBe('Hoje, 09:05');

    const todos = lista()!.querySelector<HTMLAnchorElement>('a.todos')!;
    await clicar(todos);
    expect(TestBed.inject(Router).url).toBe('/candidatos');
    expect(lista()).toBeNull();
  });

  it('CA07: mostra a falha e permite tentar de novo', async () => {
    await abrir();
    api.expectOne(NOTIFICACOES).networkError(new Error('sem conexão'));
    await passar(0);
    expect(lista()!.querySelector('[role="alert"]')!.textContent).toContain(
      'Não foi possível falar com o servidor',
    );

    await clicar(lista()!.querySelector('button')!);
    await responderLista([RITA], 1);
    expect(texto()).toContain('Rita');
  });

  it.each(['/', '/candidatos', '/candidatos?imovel=b2'])(
    'CA13 da 008: em %s, o clique fecha a lista e leva ao pedido, com o imóvel escolhido',
    async (endereco) => {
      await TestBed.inject(Router).navigateByUrl(endereco);
      await abrir();
      await responderLista([RITA, CAIO], 1);
      await clicar(links()[1]);

      expect(TestBed.inject(Router).url).toBe('/candidatos?imovel=b2&pedido=c2');
      expect(lista()).toBeNull();
    },
  );

  it('RN12 da 007: Ctrl+clique, que abre outra aba, não mexe nesta', async () => {
    await abrir();
    await responderLista([RITA], 1);
    // O jsdom não abre abas.
    links()[0].addEventListener('click', (evento) => evento.preventDefault());
    links()[0].dispatchEvent(
      new MouseEvent('click', { ctrlKey: true, bubbles: true, cancelable: true }),
    );
    await passar(0);

    expect(TestBed.inject(Router).url).toBe('/');
    expect(lista()).not.toBeNull();
  });

  it('CA08: depois da leitura, a resposta que estava no caminho não traz o número antigo', async () => {
    await responder(3);
    await passar(5000);
    const atrasada = api.expectOne(CONTAGENS);
    TestBed.inject(NotificacoesService).marcarComoLidas(['c1', 'c2']);
    await passar(0);
    api.expectOne(MARCAR_COMO_LIDAS).flushData({ marcarNotificacoesComoLidas: 1 });
    await passar(0);
    expect(contador()).toBe('1');

    atrasada.flushData({ notificacoesNaoLidas: 3, mensagensNaoLidas: 0 });
    await passar(0);
    expect(contador()).toBe('1');
  });

  it('fecha com Esc, devolvendo o foco ao sino, e com clique fora', async () => {
    await abrir();
    await responderLista([RITA], 1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await passar(0);
    expect(lista()).toBeNull();
    expect(document.activeElement).toBe(tela().querySelector('button'));

    await abrir();
    await clicar(document.body);
    expect(lista()).toBeNull();
  });
});
