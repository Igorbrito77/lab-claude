import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CONTA_CRIADA } from '../conta-criada';
import { CADASTRAR } from '../sessao.mutation';
import { SessaoService } from '../sessao.service';
import { Cadastro } from './cadastro';

const RITA = {
  Nome: 'Rita Lima',
  'E-mail': 'rita@example.com',
  Telefone: '(31) 99999-0000',
  Senha: 'segredo-da-rita',
  'Confirme a senha': 'segredo-da-rita',
};

const CONVERSA = '/imoveis/0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11/conversa';

describe('Cadastro', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<Cadastro>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Cadastro, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    document.documentElement.scrollTop = 900;
    fixture = TestBed.createComponent(Cadastro);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const campo = (rotulo: string) =>
    [...tela().querySelectorAll('app-campo')].find((elemento) =>
      elemento.querySelector('.rotulo')!.textContent!.trim().startsWith(rotulo),
    )!;
  const erroDe = (rotulo: string) => campo(rotulo).querySelector('.erro')?.textContent ?? '';
  const valores = () =>
    Object.fromEntries(
      Object.keys(RITA).map((rotulo) => [rotulo, campo(rotulo).querySelector('input')!.value]),
    );

  function enviar(mudanca: Partial<typeof RITA> = {}): void {
    for (const [rotulo, valor] of Object.entries({ ...RITA, ...mudanca })) {
      const elemento = campo(rotulo).querySelector('input')!;
      elemento.value = valor;
      elemento.dispatchEvent(new Event('input', { bubbles: true }));
    }
    fixture.detectChanges();
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fixture.detectChanges();
  }

  const recusar = (codigo: string, message: string, campos: object[] = []) =>
    api
      .expectOne(CADASTRAR)
      .flush({ errors: [{ message, extensions: { originalError: { codigo, message, campos } } }] });

  it('abre no topo, mesmo vindo do meio de uma tela comprida', () => {
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it('CA02: cria a conta, já entra e vai para "Meu perfil"', async () => {
    enviar({ Nome: ' Rita Lima ', 'E-mail': ' rita@example.com ' });
    const pedido = api.expectOne(CADASTRAR);
    expect(pedido.operation.variables).toEqual({
      dados: {
        nome: 'Rita Lima',
        email: 'rita@example.com',
        telefone: '(31) 99999-0000',
        senha: 'segredo-da-rita',
      },
    });
    pedido.flushData({
      cadastrarProprietario: { __typename: 'Proprietario', id: 'p2', nome: 'Rita Lima' } as never,
    });

    await ate(() =>
      expect(navegar).toHaveBeenCalledWith(
        '/meu-perfil',
        expect.objectContaining({ info: CONTA_CRIADA }),
      ),
    );
    expect(TestBed.inject(SessaoService).proprietario()?.nome).toBe('Rita Lima');
  });

  it('o telefone é opcional, e a senha vai como foi digitada', () => {
    const senha = '  com espaço  ';
    enviar({ Telefone: ' ', Senha: senha, 'Confirme a senha': senha });

    expect(campo('Telefone').textContent).toContain('(opcional)');
    expect(api.expectOne(CADASTRAR).operation.variables).toMatchObject({
      dados: { telefone: null, senha },
    });
  });

  it('CA03: cada campo inválido mostra o motivo, e nada é enviado', () => {
    const invalidos = {
      Nome: '   ',
      'E-mail': 'rita@',
      Telefone: '99990000',
      Senha: 'sete777',
      'Confirme a senha': 'sete777',
    };
    enviar(invalidos);

    expect(erroDe('Nome')).toBe('Campo obrigatório');
    expect(erroDe('E-mail')).toBe('Informe um e-mail válido');
    expect(erroDe('Telefone')).toContain('com DDD');
    expect(erroDe('Senha')).toBe('Use ao menos 8 caracteres');
    expect(valores()).toEqual(invalidos);
    api.expectNone(CADASTRAR);
  });

  it('CA04: confirmação diferente mostra o motivo e mantém o que foi digitado', () => {
    enviar({ 'Confirme a senha': 'outra-senha' });

    expect(erroDe('Confirme a senha')).toBe('As senhas não são iguais');
    expect(valores()).toEqual({ ...RITA, 'Confirme a senha': 'outra-senha' });
    api.expectNone(CADASTRAR);
  });

  it('CA04: acertar a senha depois também desfaz o aviso da confirmação', () => {
    enviar({ Senha: 'outra-senha' });
    expect(erroDe('Confirme a senha')).not.toBe('');

    enviar();
    expect(erroDe('Confirme a senha')).toBe('');
    api.expectOne(CADASTRAR);
  });

  it('CA05: e-mail já usado avisa no campo e leva ao login', async () => {
    enviar({ 'E-mail': 'PANCHO@example.com' });
    const mensagem = 'Já existe uma conta com este e-mail.';
    recusar('EMAIL_JA_CADASTRADO', mensagem, [{ campo: 'email', mensagem }]);

    await ate(() => expect(erroDe('E-mail')).toBe(mensagem));
    const caminho = tela().querySelector('[role=alert] a')!;
    expect(caminho.getAttribute('href')).toBe('/entrar');
    expect(valores()).toEqual({ ...RITA, 'E-mail': 'PANCHO@example.com' });
    expect(navegar).not.toHaveBeenCalled();
    expect(TestBed.inject(SessaoService).proprietario()).toBeUndefined();
  });

  it('RN03: mostra no campo o erro que só a API percebeu', async () => {
    enviar();
    const campos = [{ campo: 'senha', mensagem: 'Senha recusada' }];
    recusar('DADOS_INVALIDOS', 'Confira os campos.', campos);

    await ate(() => expect(erroDe('Senha')).toBe('Senha recusada'));
    expect(tela().querySelector('[role=alert]')!.textContent).toBe('Confira os campos.');
  });

  it('falha de conexão avisa e mantém o que foi digitado', async () => {
    enviar();
    api.expectOne(CADASTRAR).networkError(new Error('sem conexão'));

    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
    expect(valores()).toEqual(RITA);
    expect(tela().querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);
  });

  it('CA08: diz o que fica visível para qualquer pessoa e que o e-mail não fica', () => {
    expect(texto()).toContain(
      'Nome e telefone ficam visíveis para qualquer pessoa, na tela dos seus imóveis. O e-mail não fica.',
    );
  });

  describe('pedido por uma conversa (spec 009)', () => {
    const voltaAoLogin = `/entrar?voltar=${encodeURIComponent(CONVERSA)}`;
    const linksDoLogin = () =>
      [...tela().querySelectorAll('a')]
        .map((link) => link.getAttribute('href'))
        .filter((endereco) => endereco?.startsWith('/entrar'));

    beforeEach(() => {
      fixture.componentRef.setInput('voltar', CONVERSA);
      fixture.detectChanges();
    });

    it('CA02: diz o motivo, cria a conta e volta à conversa', async () => {
      expect(texto()).toContain('Para conversar, é preciso ter uma conta.');
      expect(linksDoLogin()).toEqual([voltaAoLogin]);

      enviar();
      api.expectOne(CADASTRAR).flushData({
        cadastrarProprietario: { __typename: 'Proprietario', id: 'p2', nome: 'Rita Lima' } as never,
      });
      await ate(() =>
        expect(navegar).toHaveBeenCalledExactlyOnceWith(CONVERSA, { replaceUrl: true }),
      );
    });

    it('quem já tinha conta entra com ela sem perder a conversa', async () => {
      enviar();
      const mensagem = 'Já existe uma conta com este e-mail.';
      recusar('EMAIL_JA_CADASTRADO', mensagem, [{ campo: 'email', mensagem }]);

      await ate(() => expect(linksDoLogin()).toEqual([voltaAoLogin, voltaAoLogin]));
    });

    it('CA04: não diz que a conta é só para quem anuncia', () => {
      expect(texto()).not.toContain('só para quem anuncia');
      expect(texto()).toContain('para alugar, não é preciso ter conta');
    });
  });

  it('RN01: leva ao login quem já tem conta', () => {
    const caminhos = [...tela().querySelectorAll('.ajuda a')].map((link) =>
      link.getAttribute('href'),
    );
    expect(caminhos).toContain('/entrar');
  });
});
