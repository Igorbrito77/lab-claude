import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { App } from './app';
import { SAIR } from './sessao/sessao.mutation';
import { EU, Proprietario } from './sessao/sessao.query';

describe('App', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(App);
    fixture.detectChanges();
  });

  const cabecalho = () =>
    (fixture.nativeElement as HTMLElement).querySelector('header')!.textContent!;
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const responder = (eu: Proprietario | null) =>
    ate(() => api.expectOne(EU).flushData({ eu: eu && { __typename: 'Proprietario', ...eu } }));

  it('CA03: visitante vê o nome do sistema e o login, sem a área do proprietário', async () => {
    await responder(null);

    await ate(() => expect(cabecalho()).toContain('Entrar'));
    expect(cabecalho()).toContain('Aluguel de imóveis');
    expect(cabecalho()).not.toContain('Meus imóveis');
    expect(cabecalho()).not.toContain('Sair');
  });

  it('CA06: ao recarregar a página, o proprietário continua logado até sair', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await responder({ id: 'p1', nome: 'Pancho' });
    await ate(() => expect(cabecalho()).toContain('Pancho'));
    expect(cabecalho()).toContain('Meus imóveis');

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    api.expectOne(SAIR).flushData({ sair: true });

    await ate(() => expect(cabecalho()).toContain('Entrar'));
    expect(cabecalho()).not.toContain('Pancho');
    await ate(() => expect(navegar).toHaveBeenCalledWith('/imoveis'));
  });
});
