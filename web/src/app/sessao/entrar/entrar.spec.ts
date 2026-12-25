import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ENTRAR } from '../sessao.mutation';
import { SessaoService } from '../sessao.service';
import { Entrar } from './entrar';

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
    fixture = TestBed.createComponent(Entrar);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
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
    const caminho = [...tela().querySelectorAll('a')].find(
      (link) => link.textContent === 'Cadastre-se',
    );
    expect(caminho!.getAttribute('href')).toBe('/cadastro');
  });

  it('não envia sem e-mail e senha', () => {
    entrar('', '');

    api.expectNone(ENTRAR);
    expect(tela().textContent).toContain('Campo obrigatório');
  });
});
