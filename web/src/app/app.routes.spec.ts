import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingModule } from 'apollo-angular/testing';
import { routes } from './app.routes';

describe('rotas', () => {
  it('o endereço raiz leva à lista de imóveis', async () => {
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [provideRouter(routes)],
    });

    const navegador = await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe('/imoveis');
    expect(navegador.routeNativeElement!.textContent).toContain('Imóveis para alugar');
  });
});
