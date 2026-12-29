import { Component, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { exigirLogin, soVisitante } from './exigir-login';
import { EM_SEGUNDO_PLANO, linkDeSessaoEncerrada } from './sessao-encerrada';
import { ENTRAR, SAIR } from './sessao.mutation';
import { EU } from './sessao.query';
import { SessaoService } from './sessao.service';

@Component({ template: 'tela qualquer' })
class Tela {}

const PANCHO = { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' };
const CONVERSA = '/conversas/0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11';
const LOGIN_DA_CONVERSA = `/entrar?voltar=${encodeURIComponent(CONVERSA)}`;

describe('sessão', () => {
  let api: ApolloTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [
        provideRouter([
          { path: 'entrar', component: Tela, canActivate: [soVisitante] },
          { path: 'meus-imoveis/novo', component: Tela, canActivate: [exigirLogin] },
          { path: 'cadastro', component: Tela, canActivate: [soVisitante] },
          { path: 'meus-imoveis', component: Tela },
          { path: 'publica', component: Tela },
          { path: 'conversas/:id', component: Tela, canActivate: [exigirLogin] },
        ]),
      ],
    });
    api = TestBed.inject(ApolloTestingController);
  });

  const url = () => TestBed.inject(Router).url;

  async function abrirCadastro(
    responder: () => void,
    endereco = '/meus-imoveis/novo',
  ): Promise<void> {
    const harness = await RouterTestingHarness.create();
    const navegacao = harness.navigateByUrl(endereco);
    await vi.waitFor(responder);
    await navegacao;
  }

  it('CA03: visitante que digita o endereço do cadastro vai para o login', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: null }));
    expect(url()).toBe('/entrar');
  });

  describe('sem resposta da API', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const semResposta = () => api.expectOne(EU).networkError(new Error('sem conexão'));
    /** Passa o tempo da próxima pergunta e a responde. */
    async function voltar(eu: typeof PANCHO | null): Promise<void> {
      await vi.advanceTimersByTimeAsync(5000);
      api.expectOne(EU).flushData({ eu });
      await vi.advanceTimersByTimeAsync(0);
    }
    const logado = () => TestBed.inject(SessaoService).proprietario();

    it('a tela abre, para mostrar a própria falha, e a pergunta é repetida', async () => {
      await abrirCadastro(semResposta);
      expect(url()).toBe('/meus-imoveis/novo');
      expect(logado()).toBeUndefined();

      await vi.advanceTimersByTimeAsync(4999);
      api.expectNone(EU);
      await vi.advanceTimersByTimeAsync(1);
      semResposta();
      await voltar(PANCHO);
      expect(url()).toBe('/meus-imoveis/novo');
      expect(logado()).toMatchObject({ nome: 'Pancho' });

      await vi.advanceTimersByTimeAsync(60_000);
      api.verify();
    });

    it('RN03 da 002: quando ela volta e não há login, a tela leva a ele', async () => {
      await abrirCadastro(semResposta);
      await voltar(null);

      expect(url()).toBe('/entrar');
    });

    it('RN02 da 009: quando ela volta e não há login, a conversa o pede sabendo voltar', async () => {
      await abrirCadastro(semResposta, CONVERSA);
      await voltar(null);

      expect(url()).toBe(LOGIN_DA_CONVERSA);
    });

    it('quem já saiu da tela não é levado ao login', async () => {
      await abrirCadastro(semResposta);
      await TestBed.inject(Router).navigateByUrl('/publica');
      await voltar(null);

      expect(url()).toBe('/publica');
    });

    it('quem entra antes da próxima pergunta continua logado', async () => {
      await abrirCadastro(semResposta);
      const entrada = TestBed.inject(SessaoService).entrar({ email: 'a@example.com', senha: 'x' });
      api.expectOne(ENTRAR).flushData({ entrar: PANCHO });
      await entrada;
      await vi.advanceTimersByTimeAsync(5000);

      api.expectNone(EU);
      expect(logado()).toMatchObject({ nome: 'Pancho' });
    });
  });

  it('CA06: proprietário logado abre a tela, e a API é consultada uma vez só', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: PANCHO }));
    expect(url()).toBe('/meus-imoveis/novo');

    await TestBed.inject(SessaoService).carregar();
    api.verify();
  });

  it('RN02 da 009: a conversa pede o login e diz para onde voltar', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: null }), CONVERSA);

    expect(url()).toBe(LOGIN_DA_CONVERSA);
  });

  it.each([
    [CONVERSA, CONVERSA],
    ['//site-falso.example.com', '/meus-imoveis'],
  ])('com login, o cadastro pedido por %s leva a %s', async (voltar, destino) => {
    const harness = await RouterTestingHarness.create();
    const navegacao = harness.navigateByUrl(`/cadastro?voltar=${encodeURIComponent(voltar)}`);
    await vi.waitFor(() => api.expectOne(EU).flushData({ eu: PANCHO }));
    await navegacao;

    expect(url()).toBe(destino);
  });

  it.each([
    [
      'CA07 da 006: proprietário logado é levado do cadastro a "Meus imóveis"',
      PANCHO,
      '/meus-imoveis',
    ],
    ['visitante abre o cadastro', null, '/cadastro'],
  ])('%s', async (_, eu, destino) => {
    const harness = await RouterTestingHarness.create();
    const navegacao = harness.navigateByUrl('/cadastro');
    await vi.waitFor(() => api.expectOne(EU).flushData({ eu }));
    await navegacao;

    expect(url()).toBe(destino);
  });

  function clienteQueRecebe(codigo: string): ApolloClient {
    const recusa = new ApolloLink(
      () =>
        new Observable((saida) => {
          saida.next({ errors: [{ message: 'x', extensions: { originalError: { codigo } } }] });
          saida.complete();
        }),
    );
    return new ApolloClient({
      link: ApolloLink.from([linkDeSessaoEncerrada(TestBed.inject(Injector)), recusa]),
      cache: new InMemoryCache(),
    });
  }
  const QUALQUER = gql`
    query {
      meusImoveis {
        id
      }
    }
  `;

  it('CA07: sessão vencida leva ao login em qualquer pedido', async () => {
    await expect(clienteQueRecebe('NAO_AUTENTICADO').query({ query: QUALQUER })).rejects.toThrow();

    await vi.waitFor(() => expect(url()).toBe('/entrar'));
    expect(TestBed.inject(SessaoService).proprietario()).toBeNull();
  });

  it('CA27 da 009: na conversa, o login sabe voltar a ela, mesmo com dois pedidos recusados', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: PANCHO }), CONVERSA);
    const cliente = clienteQueRecebe('NAO_AUTENTICADO');
    for (let vez = 0; vez < 2; vez++) {
      await expect(cliente.query({ query: QUALQUER })).rejects.toThrow();
      await vi.waitFor(() => expect(url()).toBe(LOGIN_DA_CONVERSA));
    }
  });

  it('CA15 da 003: sessão vencida em pedido automático encerra sem trocar de tela', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: PANCHO }));
    await expect(
      clienteQueRecebe('NAO_AUTENTICADO').query({ query: QUALQUER, context: EM_SEGUNDO_PLANO }),
    ).rejects.toThrow();

    await vi.waitFor(() => expect(TestBed.inject(SessaoService).proprietario()).toBeNull());
    expect(url()).toBe('/meus-imoveis/novo');
  });

  it('sabe se quem entrou não é a pessoa de antes de a sessão vencer', async () => {
    const sessao = TestBed.inject(SessaoService);
    async function entrar(conta: typeof PANCHO): Promise<boolean> {
      const entrada = sessao.entrar({ email: 'a@example.com', senha: 'x' });
      api.expectOne(ENTRAR).flushData({ entrar: conta });
      await entrada;
      return sessao.mudouDeConta();
    }
    const RITA = { ...PANCHO, id: 'p2', nome: 'Rita' };
    expect(await entrar(PANCHO)).toBe(false);

    // A segunda recusa já encontra a sessão encerrada.
    await sessao.encerrada(false);
    await sessao.encerrada(false);
    expect(await entrar(PANCHO)).toBe(false);
    await sessao.encerrada(false);
    expect(await entrar(RITA)).toBe(true);

    // Quem sai não deixa nada na tela.
    const saida = sessao.sair();
    api.expectOne(SAIR).flushData({ sair: true });
    await saida.catch(() => undefined);
    expect(await entrar(PANCHO)).toBe(false);
  });

  it('outras recusas não encerram a sessão', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await expect(clienteQueRecebe('IMOVEL_INATIVO').query({ query: QUALQUER })).rejects.toThrow();

    expect(navegar).not.toHaveBeenCalled();
  });
});
