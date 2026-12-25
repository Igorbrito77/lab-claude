import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CONTA_CRIADA } from '../sessao/conta-criada';
import { EU } from '../sessao/sessao.query';
import { SessaoService } from '../sessao/sessao.service';
import { MeuPerfil } from './meu-perfil';
import { EDITAR_PERFIL } from './perfil.mutation';
import { MEU_PERFIL, Perfil } from './perfil.query';

const PERFIL = {
  __typename: 'Perfil',
  nome: 'Pancho',
  email: 'pancho@example.com',
  telefone: null,
  apresentacao: null,
  foto: null,
};
const foto = (id: string) => ({ __typename: 'Foto', id, url: `/fotos/${id}` });
const arquivo = (nome = 'eu.png', tipo = 'image/png') => new File(['foto'], nome, { type: tipo });

describe('MeuPerfil', () => {
  let api: ApolloTestingController;
  let http: HttpTestingController;
  let fixture: ComponentFixture<MeuPerfil>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MeuPerfil, ApolloTestingModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    http = TestBed.inject(HttpTestingController);
    // O ambiente de teste não tem miniatura de arquivo.
    let miniatura = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++miniatura}`);
    URL.revokeObjectURL = vi.fn();
    fixture = TestBed.createComponent(MeuPerfil);
    fixture.detectChanges();
  });

  afterEach(() => {
    api.verify();
    http.verify();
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
  const controle = (rotulo: string) =>
    campo(rotulo).querySelector<HTMLInputElement>('input, textarea')!;
  const erroDe = (rotulo: string) => campo(rotulo).querySelector('.erro')?.textContent ?? '';
  const retrato = () => tela().querySelector('app-retrato')!;
  const imagem = () => retrato().querySelector('img')?.getAttribute('src');
  const recusaDaFoto = () => tela().querySelector('app-foto-do-perfil .erro')?.textContent ?? '';

  async function abrir(mudanca: Partial<Perfil> = {}): Promise<void> {
    await ate(() =>
      api.expectOne(MEU_PERFIL).flushData({ meuPerfil: { ...PERFIL, ...mudanca } as Perfil }),
    );
    await ate(() => expect(tela().querySelector('form')).not.toBeNull());
  }

  function preencher(valores: Record<string, string>): void {
    for (const [rotulo, valor] of Object.entries(valores)) {
      controle(rotulo).value = valor;
      controle(rotulo).dispatchEvent(new Event('input', { bubbles: true }));
    }
    fixture.detectChanges();
  }

  function clicar(rotulo: string): void {
    [...tela().querySelectorAll('button')]
      .find((botao) => botao.textContent!.trim() === rotulo)!
      .click();
    fixture.detectChanges();
  }

  function escolher(escolhido: File): void {
    const seletor = tela().querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(seletor, 'files', { value: [escolhido], configurable: true });
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  /** Responde ao salvamento com o que foi enviado, como a API faz, e devolve os dados. */
  async function gravar(fotoGravada: ReturnType<typeof foto> | null = null): Promise<object> {
    let dados: object = {};
    await ate(() => {
      const pedido = api.expectOne(EDITAR_PERFIL);
      dados = pedido.operation.variables['dados'] as object;
      pedido.flushData({ editarPerfil: { ...PERFIL, ...dados, foto: fotoGravada } as Perfil });
    });
    await ate(() => expect(texto()).toContain('Perfil salvo.'));
    return dados;
  }

  it('CA08: avisa o que fica visível para qualquer pessoa', async () => {
    await abrir();

    expect(tela().querySelector('.aviso')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
      'Nome, foto, telefone e apresentação ficam visíveis para qualquer pessoa, na tela dos seus ' +
        'imóveis. O e-mail só você vê.',
    );
  });

  it('CA10: mostra os dados atuais, grava os novos e muda o nome sem novo login', async () => {
    const sessao = TestBed.inject(SessaoService);
    const carregando = sessao.carregar();
    await vi.waitFor(() =>
      api
        .expectOne(EU)
        .flushData({ eu: { __typename: 'Proprietario', id: 'p1', nome: 'Pancho' } as never }),
    );
    await carregando;
    await abrir({ telefone: '3133330000', apresentacao: 'Oi.' });
    expect(controle('Nome').value).toBe('Pancho');
    expect(controle('Telefone').value).toBe('(31) 3333-0000');
    expect(controle('Apresentação').value).toBe('Oi.');

    preencher({
      Nome: ' Pancho Villa ',
      Telefone: '(31) 99999-0000',
      Apresentação: 'Alugo há anos.\n\nFale comigo.',
    });
    clicar('Salvar');

    expect(await gravar()).toEqual({
      nome: 'Pancho Villa',
      telefone: '(31) 99999-0000',
      apresentacao: 'Alugo há anos.\n\nFale comigo.',
      foto: null,
    });
    expect(sessao.proprietario()).toMatchObject({ id: 'p1', nome: 'Pancho Villa' });

    // Uma mudança nova ainda não está salva.
    preencher({ Nome: 'Pancho' });
    expect(texto()).not.toContain('Perfil salvo.');
  });

  it('CA10: o e-mail aparece, mas não pode ser alterado', async () => {
    await abrir();

    expect(controle('E-mail').value).toBe('pancho@example.com');
    expect(controle('E-mail').readOnly).toBe(true);
    expect(campo('E-mail').textContent).not.toContain('(opcional)');
  });

  it('os opcionais podem ficar vazios', async () => {
    await abrir({ telefone: '31999990000', apresentacao: 'Oi.', foto: foto('f1') });
    preencher({ Telefone: ' ', Apresentação: '' });
    clicar('Remover foto');
    clicar('Salvar');

    expect(await gravar()).toEqual({
      nome: 'Pancho',
      telefone: null,
      apresentacao: null,
      foto: null,
    });
  });

  it('RN03: dados inválidos mostram o motivo e não são enviados', async () => {
    await abrir();
    preencher({ Nome: '  ', Telefone: '9999-0000', Apresentação: 'a'.repeat(1001) });
    clicar('Salvar');

    expect(erroDe('Nome')).toBe('Campo obrigatório');
    expect(erroDe('Telefone')).toContain('com DDD');
    expect(erroDe('Apresentação')).toBe('Use até 1000 caracteres');
    api.expectNone(EDITAR_PERFIL);
  });

  it('RN03: mostra no campo o erro que só a API percebeu', async () => {
    await abrir();
    clicar('Salvar');
    const message = 'Confira os campos.';
    const campos = [{ campo: 'nome', mensagem: 'Nome recusado' }];
    await ate(() =>
      api.expectOne(EDITAR_PERFIL).flush({
        errors: [
          {
            message,
            extensions: { originalError: { codigo: 'DADOS_INVALIDOS', message, campos } },
          },
        ],
      }),
    );

    await ate(() => expect(erroDe('Nome')).toBe('Nome recusado'));
  });

  it('falha de conexão mantém o que foi digitado, e a foto aceita não sobe de novo', async () => {
    await abrir();
    preencher({ Nome: 'Rita' });
    escolher(arquivo());
    clicar('Salvar');
    await ate(() => http.expectOne('/fotos').flush(foto('nova')));
    await ate(() => api.expectOne(EDITAR_PERFIL).networkError(new Error('sem conexão')));

    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
    expect(controle('Nome').value).toBe('Rita');
    expect(imagem()).toBe('blob:1');

    clicar('Salvar');
    expect(await gravar(foto('nova'))).toMatchObject({ nome: 'Rita', foto: 'nova' });
  });

  it('CA02: vindo do cadastro, confirma a conta e oferece o primeiro imóvel', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'meu-perfil', component: MeuPerfil }]);
    const navegador = await RouterTestingHarness.create();
    await router.navigateByUrl('/meu-perfil', { info: CONTA_CRIADA });
    navegador.detectChanges();

    const aviso = navegador.routeNativeElement!.querySelector('.conta-criada')!;
    expect(aviso.textContent).toContain('Conta criada.');
    expect(aviso.querySelector('a')!.getAttribute('href')).toBe('/meus-imoveis/novo');
    // Uma só: o Apollo junta a desta tela com a da tela aberta no beforeEach.
    api.expectOne(MEU_PERFIL);
  });

  it('fora do cadastro, não há aviso de conta criada', async () => {
    await abrir();
    expect(tela().querySelector('.conta-criada')).toBeNull();
  });

  it('se salvar de novo falhar, o aviso de salvo não fica junto do erro', async () => {
    await abrir();
    clicar('Salvar');
    await gravar();
    clicar('Salvar');
    await ate(() => api.expectOne(EDITAR_PERFIL).networkError(new Error('sem conexão')));

    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
    expect(texto()).not.toContain('Perfil salvo.');
  });

  it('se o perfil não abrir, avisa e permite tentar de novo', async () => {
    await ate(() => api.expectOne(MEU_PERFIL).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível carregar seu perfil.'));

    clicar('Tentar de novo');
    await abrir();
    expect(controle('Nome').value).toBe('Pancho');
  });

  describe('foto', () => {
    it('CA11: recusada pela API, mostra o motivo e volta a anterior', async () => {
      await abrir({ foto: foto('f1') });
      expect(imagem()).toBe('/fotos/f1');

      preencher({ Nome: 'Rita' });
      escolher(arquivo('texto.jpg', 'image/jpeg'));
      expect(imagem()).toBe('blob:1');
      clicar('Salvar');
      const message = 'Use uma foto em JPEG, PNG ou WebP.';
      await ate(() =>
        http
          .expectOne('/fotos')
          .flush({ codigo: 'FOTO_INVALIDA', message }, { status: 400, statusText: 'Bad Request' }),
      );

      await ate(() => expect(recusaDaFoto()).toBe(message));
      expect(imagem()).toBe('/fotos/f1');
      expect(controle('Nome').value).toBe('Rita');
      api.expectNone(EDITAR_PERFIL);
    });

    it('CA11: troca a foto ao salvar', async () => {
      await abrir({ foto: foto('f1') });
      escolher(arquivo());
      http.expectNone('/fotos');
      clicar('Salvar');
      await ate(() => http.expectOne('/fotos').flush(foto('nova')));

      expect(await gravar(foto('nova'))).toMatchObject({ foto: 'nova' });
      expect(imagem()).toBe('/fotos/nova');
    });

    it('CA11: ao remover, volta a inicial do nome', async () => {
      await abrir({ foto: foto('f1') });
      clicar('Remover foto');

      expect(imagem()).toBeUndefined();
      expect(retrato().textContent!.trim()).toBe('P');
      clicar('Salvar');
      expect(await gravar()).toMatchObject({ foto: null });
    });

    it('arquivo de outro tipo é recusado na escolha, e a foto de antes continua', async () => {
      await abrir({ foto: foto('f1') });
      escolher(arquivo('a.pdf', 'application/pdf'));

      expect(recusaDaFoto()).toBe('Use uma foto em JPEG, PNG ou WebP.');
      expect(imagem()).toBe('/fotos/f1');
    });

    it('trocada durante o envio, a que vale é a última', async () => {
      await abrir();
      escolher(arquivo('a.png'));
      clicar('Salvar');
      await ate(() => {
        const primeira = http.expectOne('/fotos');
        escolher(arquivo('b.png'));
        primeira.flush(foto('a'));
      });
      await ate(() => http.expectOne('/fotos').flush(foto('b')));

      expect(await gravar(foto('b'))).toMatchObject({ foto: 'b' });
    });

    it('libera as miniaturas ao sair da tela', async () => {
      await abrir();
      escolher(arquivo());
      fixture.destroy();

      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    });
  });
});
