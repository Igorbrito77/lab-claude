import { Component, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { exigirLogin, soVisitante } from './exigir-login';
import { EM_SEGUNDO_PLANO, linkDeSessaoEncerrada } from './sessao-encerrada';
import { EU } from './sessao.query';
import { SessaoService } from './sessao.service';

@Component({ template: 'tela qualquer' })
class Tela {}

const PANCHO = { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' };

describe('sessão', () => {
  let api: ApolloTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [
        provideRouter([
          { path: 'entrar', component: Tela },
          { path: 'meus-imoveis/novo', component: Tela, canActivate: [exigirLogin] },
          { path: 'cadastro', component: Tela, canActivate: [soVisitante] },
          { path: 'meus-imoveis', component: Tela },
        ]),
      ],
    });
    api = TestBed.inject(ApolloTestingController);
  });

  const url = () => TestBed.inject(Router).url;

  async function abrirCadastro(responder: () => void): Promise<void> {
    const harness = await RouterTestingHarness.create();
    const navegacao = harness.navigateByUrl('/meus-imoveis/novo');
    await vi.waitFor(responder);
    await navegacao;
  }

  it('CA03: visitante que digita o endereço do cadastro vai para o login', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: null }));
    expect(url()).toBe('/entrar');
  });

  it('sem resposta da API, também vai para o login', async () => {
    await abrirCadastro(() => api.expectOne(EU).networkError(new Error('sem conexão')));
    expect(url()).toBe('/entrar');
  });

  it('CA06: proprietário logado abre a tela, e a API é consultada uma vez só', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: PANCHO }));
    expect(url()).toBe('/meus-imoveis/novo');

    await TestBed.inject(SessaoService).carregar();
    api.verify();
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

  it('CA15 da 003: sessão vencida em pedido automático encerra sem trocar de tela', async () => {
    await abrirCadastro(() => api.expectOne(EU).flushData({ eu: PANCHO }));
    await expect(
      clienteQueRecebe('NAO_AUTENTICADO').query({ query: QUALQUER, context: EM_SEGUNDO_PLANO }),
    ).rejects.toThrow();

    await vi.waitFor(() => expect(TestBed.inject(SessaoService).proprietario()).toBeNull());
    expect(url()).toBe('/meus-imoveis/novo');
  });

  it('outras recusas não encerram a sessão', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await expect(clienteQueRecebe('IMOVEL_INATIVO').query({ query: QUALQUER })).rejects.toThrow();

    expect(navegar).not.toHaveBeenCalled();
  });
});
