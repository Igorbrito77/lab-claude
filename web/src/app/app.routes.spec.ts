import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { routes } from './app.routes';
import { EU } from './sessao/sessao.query';

describe('rotas', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [provideRouter(routes)],
    }),
  );

  it('o endereço raiz leva à lista de imóveis', async () => {
    const navegador = await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe('/imoveis');
    expect(navegador.routeNativeElement!.textContent).toContain('Imóveis para alugar');
  });

  it('CA09 da 006: sem login, "Meu perfil" leva ao login', async () => {
    const navegador = await RouterTestingHarness.create();
    const navegacao = navegador.navigateByUrl('/meu-perfil');
    await vi.waitFor(() =>
      TestBed.inject(ApolloTestingController).expectOne(EU).flushData({ eu: null }),
    );
    await navegacao;

    expect(TestBed.inject(Router).url).toBe('/entrar');
  });
});
