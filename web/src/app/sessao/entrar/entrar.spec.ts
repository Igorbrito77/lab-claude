import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ENTRAR } from '../sessao.mutation';
import { SessaoService } from '../sessao.service';
import { Entrar } from './entrar';

const CONVERSA = '/imoveis/0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11/conversa';

describe('Entrar', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<Entrar>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Entrar, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    document.documentElement.scrollTop = 900;
    fixture = TestBed.createComponent(Entrar);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const cadastro = () =>
    [...tela().querySelectorAll('a')].find((link) => link.textContent === 'Cadastre-se')!;
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  function entrar(email: string, senha: string): void {
    const [campoEmail, campoSenha] = tela().querySelectorAll('input');
    for (const [campo, valor] of [
      [campoEmail, email],
      [campoSenha, senha],
    ] as const) {
      campo.value = valor;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tela().querySelector('button')!.click();
    fixture.detectChanges();
  }

  it('abre no topo, mesmo vindo do meio de uma tela comprida', () => {
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it('CA01: entra e vai para "Meus imóveis"', async () => {
    entrar('pancho@example.com', 'segredo');
    const pedido = api.expectOne(ENTRAR);
    expect(pedido.operation.variables).toEqual({
      dados: { email: 'pancho@example.com', senha: 'segredo' },
    });
    pedido.flushData({ entrar: { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' } });

    await ate(() => expect(navegar).toHaveBeenCalledWith('/meus-imoveis'));
    expect(TestBed.inject(SessaoService).proprietario()?.nome).toBe('Pancho');
  });

  it('CA02: mostra a recusa da API e continua na tela', async () => {
    const message = 'E-mail ou senha incorretos.';
    entrar('pancho@example.com', 'errada');
    api.expectOne(ENTRAR).flush({
      errors: [
        { message, extensions: { originalError: { codigo: 'CREDENCIAIS_INVALIDAS', message } } },
      ],
    });

    await ate(() => expect(tela().textContent).toContain(message));
    expect(navegar).not.toHaveBeenCalled();
    expect(tela().querySelector('button')!.disabled).toBe(false);
  });

  it('CA01 da 006: leva ao cadastro quem ainda não tem conta', () => {
    expect(cadastro().getAttribute('href')).toBe('/cadastro');
  });

  describe('pedido por uma conversa (spec 009)', () => {
    function pedirPor(voltar: string): void {
      fixture.componentRef.setInput('voltar', voltar);
      fixture.detectChanges();
    }
    async function entrarComoRita(): Promise<void> {
      entrar('rita@example.com', 'segredo');
      api
        .expectOne(ENTRAR)
        .flushData({ entrar: { __typename: 'Proprietario', id: 'p2', nome: 'Rita' } as never });
      await ate(() => expect(navegar).toHaveBeenCalled());
    }

    it('CA02: diz o motivo, leva ao cadastro sem perder a conversa e volta a ela', async () => {
      pedirPor(CONVERSA);
      expect(texto()).toContain('Para conversar, é preciso ter uma conta.');
      expect(cadastro().getAttribute('href')).toBe(
        `/cadastro?voltar=${encodeURIComponent(CONVERSA)}`,
      );

      await entrarComoRita();
      expect(navegar).toHaveBeenCalledExactlyOnceWith(CONVERSA, { replaceUrl: true });
    });

    it('quem veio da tela de um imóvel volta a ela, sem o aviso da conversa', async () => {
      const imovel = CONVERSA.replace('/conversa', '');
      pedirPor(imovel);
      expect(texto()).toContain('Depois de entrar, você volta ao imóvel.');
      expect(texto()).not.toContain('Para conversar');

      await entrarComoRita();
      expect(navegar).toHaveBeenCalledExactlyOnceWith(imovel, { replaceUrl: true });
    });

    it('um endereço que não é de conversa é ignorado', async () => {
      pedirPor('https://site-falso.example.com/conversas');
      expect(texto()).not.toContain('Para conversar');
      expect(cadastro().getAttribute('href')).toBe('/cadastro');

      await entrarComoRita();
      expect(navegar).toHaveBeenCalledExactlyOnceWith('/meus-imoveis');
    });

    it('CA04: não diz que a conta é só para quem anuncia', () => {
      expect(texto()).not.toContain('só para quem anuncia');
      expect(texto()).toContain('para alugar, não é preciso ter conta');
    });
  });

  it('não envia sem e-mail e senha', () => {
    entrar('', '');

    api.expectNone(ENTRAR);
    expect(tela().textContent).toContain('Campo obrigatório');
  });
});
