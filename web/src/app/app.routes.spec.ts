import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ANUNCIO } from './anuncios/anuncios.query';
import { routes } from './app.routes';
import { CANDIDATOS } from './candidatos/candidatos.query';
import { emPagina } from './comum/paginacao/pagina.exemplo';
import { COM_A_RITA, mensagem, participante, recusa } from './conversas/conversa.exemplo';
import { INICIAR_CONVERSA } from './conversas/conversas.mutation';
import { CONVERSA, INICIO_DE_CONVERSA } from './conversas/conversas.query';
import { ANUNCIO_ABERTO, IMOVEL } from './imoveis/imovel.exemplo';
import { MEUS_IMOVEIS } from './imoveis/imoveis.query';
import { ENTRAR } from './sessao/sessao.mutation';
import { EU } from './sessao/sessao.query';

describe('rotas', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [provideRouter(routes, withComponentInputBinding())],
    }),
  );

  it.each([
    ['o visitante ao login', null, '/entrar'],
    [
      'quem já está logado aos próprios imóveis',
      { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' },
      '/meus-imoveis',
    ],
  ])('o endereço raiz leva %s', async (_, eu, destino) => {
    const navegador = await RouterTestingHarness.create();
    const navegacao = navegador.navigateByUrl('/');
    await vi.waitFor(() => TestBed.inject(ApolloTestingController).expectOne(EU).flushData({ eu }));
    await navegacao;

    expect(TestBed.inject(Router).url).toBe(destino);
  });

  it.each([
    ['CA09 da 006', '/meu-perfil'],
    ['CA01 da 007', '/candidatos?imovel=a1'],
    ['CA15 da 009', '/conversas'],
  ])('%s: sem login, %s leva ao login', async (_criterio, endereco) => {
    const navegador = await RouterTestingHarness.create();
    const navegacao = navegador.navigateByUrl(endereco);
    await vi.waitFor(() =>
      TestBed.inject(ApolloTestingController).expectOne(EU).flushData({ eu: null }),
    );
    await navegacao;

    expect(TestBed.inject(Router).url).toBe('/entrar');
  });

  describe('candidatos (spec 007)', () => {
    let navegador: RouterTestingHarness;
    const url = () => TestBed.inject(Router).url;
    const ate = (conferir: () => void) =>
      vi.waitFor(() => {
        navegador.detectChanges();
        conferir();
      });

    async function abrirComLogin(endereco: string): Promise<void> {
      navegador = await RouterTestingHarness.create();
      const navegacao = navegador.navigateByUrl(endereco);
      const eu = { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' };
      await vi.waitFor(() =>
        TestBed.inject(ApolloTestingController).expectOne(EU).flushData({ eu }),
      );
      await navegacao;
    }

    it('CA15: recarregar com a API fora do ar mostra a falha da tela, e não o login', async () => {
      const api = TestBed.inject(ApolloTestingController);
      navegador = await RouterTestingHarness.create();
      const navegacao = navegador.navigateByUrl('/candidatos');
      await vi.waitFor(() => api.expectOne(EU).networkError(new Error('sem conexão')));
      await navegacao;
      await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('sem conexão')));

      const tela = () => navegador.routeNativeElement!;
      await ate(() =>
        expect(tela().textContent).toContain('Não foi possível carregar os candidatos.'),
      );
      expect(url()).toBe('/candidatos');

      tela().querySelector('button')!.click();
      await ate(() =>
        api
          .expectOne(CANDIDATOS)
          .flushData({ candidatos: { ...emPagina([]), visita: '2026-12-25T15:00:00.000Z' } }),
      );
      await ate(() => expect(tela().textContent).toContain('Nenhum candidato ainda.'));
    });

    it('CA09: o endereço antigo leva à tela com o imóvel escolhido', async () => {
      await abrirComLogin('/meus-imoveis/a1/candidatos');

      expect(url()).toBe('/candidatos?imovel=a1');
      expect(navegador.routeNativeElement!.querySelector('h1')!.textContent).toBe('Candidatos');
    });

    it('CA11: depois de trocar de imóvel, voltar leva à lista com os filtros dela', async () => {
      // No sistema, é o próprio roteador que liga isto ao começar.
      TestBed.inject(Router).setUpLocationChangeListener();
      await abrirComLogin('/meus-imoveis?tipo=APARTAMENTO');
      await ate(() =>
        TestBed.inject(ApolloTestingController)
          .expectOne(MEUS_IMOVEIS)
          .flushData({ meusImoveis: emPagina([IMOVEL]) }),
      );
      await ate(() =>
        navegador
          .routeNativeElement!.querySelector<HTMLAnchorElement>('a[href^="/candidatos"]')!
          .click(),
      );
      await ate(() => expect(url()).toBe('/candidatos?imovel=a1'));

      const imovel = navegador.routeNativeElement!.querySelector('select')!;
      imovel.value = '';
      imovel.dispatchEvent(new Event('change'));
      await ate(() => expect(url()).toBe('/candidatos'));

      TestBed.inject(Location).back();
      await ate(() => expect(url()).toBe('/meus-imoveis?tipo=APARTAMENTO'));
    });
  });

  describe('conversa (spec 009)', () => {
    const IMOVEL_ID = '0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11';
    const CONVERSA_ID = '7d3c0a52-94e1-4f0e-8c1b-2f6a5d9b7e30';
    let navegador: RouterTestingHarness;
    const api = () => TestBed.inject(ApolloTestingController);
    const url = () => TestBed.inject(Router).url;
    const tela = () => navegador.routeNativeElement!;
    const ate = (conferir: () => void) =>
      vi.waitFor(() => {
        navegador.detectChanges();
        conferir();
      });

    /** O visitante está na tela do imóvel e usa o botão. */
    async function pedirConversa(): Promise<void> {
      TestBed.inject(Router).setUpLocationChangeListener();
      navegador = await RouterTestingHarness.create(`/imoveis/${IMOVEL_ID}`);
      await responderAnuncio();
      await ate(() =>
        [...tela().querySelectorAll('a')]
          .find((link) => link.textContent!.trim() === 'Conversar com o proprietário')!
          .click(),
      );
      await ate(() => api().expectOne(EU).flushData({ eu: null }));
      await ate(() => expect(url()).toContain('/entrar?voltar='));
    }
    const responderAnuncio = (meu = false) =>
      ate(() =>
        api()
          .expectOne(ANUNCIO)
          .flushData({ anuncio: { ...ANUNCIO_ABERTO, id: IMOVEL_ID, meu } }),
      );
    function preencher(seletor: string, valor: string): void {
      const campo = tela().querySelector<HTMLInputElement>(seletor)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    }
    async function entrar(nome: string): Promise<void> {
      preencher('input[type=email]', 'alguem@example.com');
      preencher('input[type=password]', 'segredo');
      tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await ate(() =>
        api()
          .expectOne(ENTRAR)
          .flushData({ entrar: { __typename: 'Proprietario', id: 'p2', nome } as never }),
      );
    }

    it('CA02 e CA05: do imóvel ao login, à conversa e, ao voltar, ao imóvel', async () => {
      await pedirConversa();
      expect(tela().textContent).toContain('Para conversar, é preciso ter uma conta.');
      await entrar('Rita');
      await ate(() =>
        api()
          .expectOne(INICIO_DE_CONVERSA.proprietario)
          .flushData({ inicio: { conversaId: null, outro: participante('Pancho') } }),
      );
      await ate(() => expect(tela().querySelector('textarea')).not.toBeNull());
      expect(url()).toBe(`/imoveis/${IMOVEL_ID}/conversa`);

      preencher('textarea', 'Aceita gato?');
      tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await ate(() =>
        api().expectOne(INICIAR_CONVERSA.proprietario).flushData({ iniciada: CONVERSA_ID }),
      );
      await ate(() =>
        api()
          .expectOne(CONVERSA)
          .flushData({ conversa: COM_A_RITA, mensagens: [mensagem(1, { minha: true })] }),
      );
      expect(url()).toBe(`/conversas/${CONVERSA_ID}`);
      // Quem acabou de começar a conversa segue escrevendo.
      await ate(() => expect(document.activeElement).toBe(tela().querySelector('textarea')));

      TestBed.inject(Location).back();
      await ate(() => expect(url()).toBe(`/imoveis/${IMOVEL_ID}`));
    });

    it('do pedido do candidato à conversa com ele', async () => {
      navegador = await RouterTestingHarness.create();
      const navegacao = navegador.navigateByUrl(`/candidatos/${IMOVEL_ID}/conversa`);
      const eu = { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' };
      await vi.waitFor(() => api().expectOne(EU).flushData({ eu }));
      await navegacao;
      await ate(() => {
        const pedido = api().expectOne(INICIO_DE_CONVERSA.candidato);
        expect(pedido.operation.variables).toEqual({ id: IMOVEL_ID });
        pedido.flushData({ inicio: { conversaId: null, outro: participante('Rita') } });
      });

      await ate(() => expect(tela().querySelector('h1')!.textContent).toBe('Rita'));
      expect(tela().querySelector('a')!.getAttribute('href')).toBe(
        `/candidatos?pedido=${IMOVEL_ID}`,
      );
    });

    it('CA03: o dono que entra chega à tela do imóvel dele', async () => {
      await pedirConversa();
      await entrar('Pancho');
      await ate(() =>
        api()
          .expectOne(INICIO_DE_CONVERSA.proprietario)
          .flush(recusa('CONVERSA_NO_PROPRIO_IMOVEL', 'Este imóvel é seu.')),
      );
      await ate(() => expect(url()).toBe(`/imoveis/${IMOVEL_ID}`));
      await responderAnuncio(true);

      await ate(() => expect(tela().textContent).toContain('Este imóvel é seu.'));
    });
  });
});
