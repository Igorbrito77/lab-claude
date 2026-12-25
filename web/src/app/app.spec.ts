import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { App } from './app';
import { SAIR } from './sessao/sessao.mutation';
import { EU, Proprietario } from './sessao/sessao.query';
import { SessaoService } from './sessao/sessao.service';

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
  const sino = () =>
    (fixture.nativeElement as HTMLElement).querySelector('header app-botao-notificacoes');
  const conversas = () =>
    (fixture.nativeElement as HTMLElement).querySelector('header app-botao-conversas');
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
    const acesso = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.acesso a')];
    // CA01 da 006
    expect(acesso.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Entrar', '/entrar'],
      ['Cadastre-se', '/cadastro'],
    ]);
    expect(sino()).toBeNull();
    // CA15 da 009
    expect(conversas()).toBeNull();
    expect(cabecalho()).toContain('Aluguel de imóveis');
    expect(cabecalho()).not.toContain('Meus imóveis');
    expect(cabecalho()).not.toContain('Candidatos');
    expect(cabecalho()).not.toContain('Sair');
  });

  it('sem resposta da API, não oferece "Entrar" a quem pode estar logado', async () => {
    await ate(() => api.expectOne(EU).networkError(new Error('sem conexão')));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(cabecalho()).not.toContain('Entrar');
    expect(cabecalho()).not.toContain('Meus imóveis');
  });

  it('o nome do sistema leva à lista de imóveis', () => {
    const marca = (fixture.nativeElement as HTMLElement).querySelector('header .marca')!;
    expect(marca.getAttribute('href')).toBe('/imoveis');
  });

  it('CA01 da 003: com login, o sino fica no fim do cabeçalho, e some ao sair', async () => {
    await responder({ id: 'p1', nome: 'Pancho' });
    await ate(() => expect(sino()).not.toBeNull());
    expect(sino()!.matches('header > :last-child > :last-child')).toBe(true);
    // RN16 da 009
    expect(conversas()!.nextElementSibling).toBe(sino());

    await TestBed.inject(SessaoService).encerrada(false);
    await ate(() => expect(sino()).toBeNull());
    expect(cabecalho()).toContain('Entrar');
  });

  it('CA06: ao recarregar a página, o proprietário continua logado até sair', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await responder({ id: 'p1', nome: 'Pancho' });
    await ate(() => expect(cabecalho()).toContain('Pancho'));
    const pessoa = (fixture.nativeElement as HTMLElement).querySelector('header .pessoa')!;
    expect(pessoa.getAttribute('href')).toBe('/meu-perfil');
    const menu = [...(fixture.nativeElement as HTMLElement).querySelectorAll('header nav a')];
    // RN01 da 007
    expect(menu.map((link) => [link.textContent!.trim(), link.getAttribute('href')])).toEqual([
      ['Imóveis', '/imoveis'],
      ['Meus imóveis', '/meus-imoveis'],
      ['Candidatos', '/candidatos'],
    ]);
    expect(cabecalho()).not.toContain('Cadastre-se');

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    api.expectOne(SAIR).flushData({ sair: true });

    await ate(() => expect(cabecalho()).toContain('Entrar'));
    expect(cabecalho()).not.toContain('Pancho');
    await ate(() => expect(navegar).toHaveBeenCalledWith('/imoveis'));
  });
});
