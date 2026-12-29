import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ENTRAR } from '../sessao.mutation';
import { SessaoService } from '../sessao.service';
import { JanelaLogin } from './janela-login';
import { simularJanelas } from './janela-login.exemplo';

const IMOVEL = '/imoveis/0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11';

describe('JanelaLogin', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<JanelaLogin>;
  const aoEntrar = vi.fn();
  const fechou = vi.fn();

  beforeEach(() => {
    simularJanelas();
    aoEntrar.mockClear();
    fechou.mockClear();
    TestBed.configureTestingModule({
      imports: [JanelaLogin, ApolloTestingModule],
      providers: [provideRouter([])],
    });
    api = TestBed.inject(ApolloTestingController);
    vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue(`${IMOVEL}?tipo=CASA`);
    fixture = TestBed.createComponent(JanelaLogin);
    fixture.componentRef.setInput('aoEntrar', aoEntrar);
    fixture.componentInstance.fechou.subscribe(fechou);
    // Fora da página, o campo não recebe o foco.
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
  });
  afterEach(() => fixture.nativeElement.remove());

  const tela = () => fixture.nativeElement as HTMLElement;
  const janela = () => tela().querySelector('dialog')!;
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  function entrar(): void {
    const valores = ['rita@example.com', 'segredo'];
    tela()
      .querySelectorAll('input')
      .forEach((campo, i) => {
        campo.value = valores[i];
        campo.dispatchEvent(new Event('input', { bubbles: true }));
      });
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fixture.detectChanges();
  }

  it('abre com o nome "Login" e o foco no e-mail', () => {
    expect(janela().open).toBe(true);
    const titulo = tela().querySelector(`#${janela().getAttribute('aria-labelledby')}`)!;
    expect(titulo.textContent).toBe('Login');
    expect(document.activeElement).toBe(tela().querySelector('input[type=email]'));
  });

  it('com a senha certa, avisa quem a abriu, já com a pessoa logada', async () => {
    aoEntrar.mockImplementationOnce(() =>
      expect(TestBed.inject(SessaoService).proprietario()?.nome).toBe('Rita'),
    );
    entrar();
    api
      .expectOne(ENTRAR)
      .flushData({ entrar: { __typename: 'Proprietario', id: 'p2', nome: 'Rita' } as never });

    await ate(() => expect(aoEntrar).toHaveBeenCalledOnce());
    expect(fechou).not.toHaveBeenCalled();
  });

  it('com a senha errada, mostra o motivo e continua aberta', async () => {
    const message = 'E-mail ou senha incorretos.';
    entrar();
    api.expectOne(ENTRAR).flush({
      errors: [
        { message, extensions: { originalError: { codigo: 'CREDENCIAIS_INVALIDAS', message } } },
      ],
    });

    await ate(() => expect(tela().textContent).toContain(message));
    expect(janela().open).toBe(true);
    expect(aoEntrar).not.toHaveBeenCalled();
  });

  it('fecha no botão e no fundo, mas não ao clicar no conteúdo', () => {
    const pressionar = (alvo: Element) =>
      alvo.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    pressionar(tela().querySelector('h2')!);
    expect(fechou).not.toHaveBeenCalled();

    pressionar(janela());
    expect(fechou).toHaveBeenCalledTimes(1);
    janela().open = true;
    tela().querySelector<HTMLButtonElement>('[aria-label=Fechar]')!.click();
    expect(fechou).toHaveBeenCalledTimes(2);
  });

  it('quem não tem conta vai ao cadastro, que sabe voltar a esta tela', () => {
    expect(tela().querySelector('a')!.getAttribute('href')).toBe(
      `/cadastro?voltar=${encodeURIComponent(IMOVEL)}`,
    );
    expect(tela().textContent).not.toContain('Para conversar');
  });

  it('pedida por uma conversa, diz o motivo, e o cadastro leva a ela', () => {
    fixture.componentRef.setInput('conversa', `${IMOVEL}/conversa`);
    fixture.detectChanges();

    expect(tela().textContent).toContain('Para conversar, é preciso ter uma conta.');
    expect(tela().querySelector('a')!.getAttribute('href')).toBe(
      `/cadastro?voltar=${encodeURIComponent(`${IMOVEL}/conversa`)}`,
    );
  });
});
