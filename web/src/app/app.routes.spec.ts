import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { routes } from './app.routes';
import { CANDIDATOS } from './candidatos/candidatos.query';
import { emPagina } from './comum/paginacao/pagina.exemplo';
import { IMOVEL } from './imoveis/imovel.exemplo';
import { MEUS_IMOVEIS } from './imoveis/imoveis.query';
import { EU } from './sessao/sessao.query';

describe('rotas', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [provideRouter(routes, withComponentInputBinding())],
    }),
  );

  it('o endereço raiz leva à lista de imóveis', async () => {
    const navegador = await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe('/imoveis');
    expect(navegador.routeNativeElement!.textContent).toContain('Imóveis para alugar');
  });

  it.each([
    ['CA09 da 006', '/meu-perfil'],
    ['CA01 da 007', '/candidatos?imovel=a1'],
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
});
