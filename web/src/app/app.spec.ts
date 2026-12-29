import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { App } from './app';
import { simularJanelas } from './sessao/janela-login/janela-login.exemplo';
import { ENTRAR, SAIR } from './sessao/sessao.mutation';
import { EU, Proprietario } from './sessao/sessao.query';
import { SessaoService } from './sessao/sessao.service';

@Component({ template: 'tela qualquer' })
class Tela {}

describe('App', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, ApolloTestingModule],
      providers: [provideRouter([{ path: '**', component: Tela }])],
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
    const acesso = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.acesso > *')];
    // CA01 da 006
    expect(acesso.map((acao) => [acao.textContent!.trim(), acao.getAttribute('href')])).toEqual([
      ['Entrar', null],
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

  describe('login pelo cabeçalho', () => {
    const PANCHO = { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' };
    const RITA = { ...PANCHO, id: 'p2', nome: 'Rita' };
    const url = () => TestBed.inject(Router).url;
    const janela = () => (fixture.nativeElement as HTMLElement).querySelector('dialog');

    async function abrirJanela(): Promise<void> {
      await ate(() => expect(cabecalho()).toContain('Entrar'));
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('header button')!
        .click();
      await ate(() => expect(janela()?.open).toBe(true));
    }
    async function entrarComo(conta: typeof PANCHO): Promise<void> {
      await abrirJanela();
      janela()!
        .querySelectorAll('input')
        .forEach((campo) => {
          campo.value = 'rita@example.com';
          campo.dispatchEvent(new Event('input', { bubbles: true }));
        });
      janela()!.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await ate(() => api.expectOne(ENTRAR).flushData({ entrar: conta }));
      await ate(() => expect(janela()).toBeNull());
    }

    beforeEach(async () => {
      simularJanelas();
      // Fora da página, nada recebe o foco.
      document.body.append(fixture.nativeElement);
      await TestBed.inject(Router).navigateByUrl('/imoveis?tipo=CASA');
    });

    it('a pessoa entra por uma janela e continua na mesma tela, com o foco no nome dela', async () => {
      await responder(null);
      await entrarComo(PANCHO);

      expect(url()).toBe('/imoveis?tipo=CASA');
      expect(cabecalho()).toContain('Pancho');
      await ate(() => expect(document.activeElement?.className).toContain('pessoa'));
    });

    it('a janela fecha ao mudar de tela', async () => {
      await responder(null);
      await abrirJanela();
      await TestBed.inject(Router).navigateByUrl('/cadastro');

      await ate(() => expect(janela()).toBeNull());
    });

    it.each([
      ['a mesma pessoa continua na tela', PANCHO, '/candidatos'],
      ['outra pessoa não fica com os dados da anterior', RITA, '/imoveis'],
    ])('depois de a sessão vencer, %s', async (_, conta, destino) => {
      await TestBed.inject(Router).navigateByUrl('/candidatos');
      await responder(PANCHO);
      await ate(() => expect(cabecalho()).toContain('Pancho'));
      await TestBed.inject(SessaoService).encerrada(false);
      await entrarComo(conta);

      await ate(() => expect(url()).toBe(destino));
    });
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
