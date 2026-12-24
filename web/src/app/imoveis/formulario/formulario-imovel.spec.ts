import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { FOTO, IMOVEL } from '../imovel.exemplo';
import { Imovel } from '../imovel.model';
import { CADASTRAR_IMOVEL, EDITAR_IMOVEL } from '../imoveis.mutation';
import { MEU_IMOVEL } from '../imoveis.query';
import { FormularioImovel } from './formulario-imovel';

const OBRIGATORIOS = {
  Tipo: 'CASA',
  'Valor do aluguel (R$)': '1.234,10',
  CEP: '01000-000',
  Logradouro: 'Rua São João',
  Número: '10',
  Bairro: 'Centro',
  UF: 'SP',
};
const CIDADES = {
  SP: ['Campinas', 'São Paulo'],
  RJ: ['Niterói', 'Nova Iguaçu'],
  MG: ['Abaeté', 'Belo Horizonte'],
};
const jpg = (nome = 'casa.jpg') => new File(['foto'], nome, { type: 'image/jpeg' });

describe('FormularioImovel', () => {
  let api: ApolloTestingController;
  let http: HttpTestingController;
  let fixture: ComponentFixture<FormularioImovel>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioImovel, ApolloTestingModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    http = TestBed.inject(HttpTestingController);
    // O ambiente de teste não tem miniatura de arquivo.
    let miniatura = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++miniatura}`);
    URL.revokeObjectURL = vi.fn();
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(FormularioImovel);
  });

  afterEach(() => {
    try {
      api.verify();
      http.verify();
    } finally {
      // Sem isto, um teste que falha aqui derruba os seguintes.
      TestBed.resetTestingModule();
    }
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const botaoSalvar = () => tela().querySelector<HTMLButtonElement>('button[type=submit]')!;

  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  const campo = (rotulo: string) =>
    [...tela().querySelectorAll<HTMLElement>('app-campo')].find((elemento) =>
      elemento.querySelector('.rotulo')!.textContent!.trim().startsWith(rotulo),
    )!;
  const controle = (rotulo: string) =>
    campo(rotulo).querySelector<HTMLInputElement>('input, select, textarea')!;
  const erroDe = (rotulo: string) => campo(rotulo).querySelector('.erro')?.textContent ?? '';

  function preencher(valores: Record<string, string>): void {
    for (const [rotulo, valor] of Object.entries(valores)) {
      const elemento = controle(rotulo);
      elemento.value = valor;
      elemento.dispatchEvent(new Event('input', { bubbles: true }));
      elemento.dispatchEvent(new Event('change', { bubbles: true }));
    }
    fixture.detectChanges();
  }

  /** Responde à lista de cidades da UF escolhida. */
  async function carregarCidades(uf: keyof typeof CIDADES): Promise<void> {
    await ate(() =>
      http
        .expectOne((pedido) => pedido.url.endsWith(`/${uf}/municipios`))
        .flush(CIDADES[uf].map((nome) => ({ nome }))),
    );
    await ate(() => expect(controle('Cidade').placeholder).toBe(''));
  }

  function escolherFotos(...arquivos: File[]): void {
    const seletor = tela().querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(seletor, 'files', { value: arquivos, configurable: true });
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  /** Preenche tudo o que é obrigatório, com uma foto. */
  async function preencherValido(): Promise<void> {
    preencher(OBRIGATORIOS);
    await carregarCidades('SP');
    preencher({ Cidade: 'São Paulo' });
    escolherFotos(jpg());
  }

  /** Responde ao envio da próxima foto. */
  const aceitarFoto = (id: string) =>
    ate(() => http.expectOne('/fotos').flush({ id, url: `/fotos/${id}` }));

  /** Aceita a foto e devolve o pedido de cadastro que vem em seguida. */
  async function pedidoDeCadastro() {
    await aceitarFoto('nova');
    return vi.waitFor(() => api.expectOne(CADASTRAR_IMOVEL));
  }

  const fotos = () =>
    [...tela().querySelectorAll('app-fotos-do-imovel li img')].map((img) =>
      img.getAttribute('src'),
    );
  const erroDasFotos = () => tela().querySelector('fieldset > .erro')?.textContent ?? '';
  function removerFoto(posicao: number): void {
    tela().querySelector<HTMLButtonElement>(`[aria-label="Remover foto ${posicao}"]`)!.click();
    fixture.detectChanges();
  }

  function salvar(): void {
    botaoSalvar().click();
    fixture.detectChanges();
  }

  const recusa = (codigo: string, message: string, extra: object = {}) => ({
    errors: [{ message, extensions: { originalError: { codigo, message, ...extra } } }],
  });

  describe('cadastro', () => {
    beforeEach(() => fixture.detectChanges());

    it('CA01: envia os dados e volta para a lista', async () => {
      await preencherValido();
      preencher({ Quartos: '2', Área: '72,5' });
      salvar();

      const pedido = await pedidoDeCadastro();
      expect(pedido.operation.variables).toEqual({
        dados: {
          tipo: 'CASA',
          cep: '01000-000',
          logradouro: 'Rua São João',
          numero: '10',
          complemento: null,
          bairro: 'Centro',
          cidade: 'São Paulo',
          uf: 'SP',
          valorAluguel: '1234.10',
          quartos: 2,
          areaM2: '72.5',
          descricao: null,
          fotos: ['nova'],
        },
      });
      expect(navegar).not.toHaveBeenCalled();
      pedido.flushData({ cadastrarImovel: IMOVEL });
      await ate(() => expect(navegar).toHaveBeenCalledWith('/meus-imoveis'));
    });

    it('CA02: logradouro só com espaços mostra o motivo e não envia', async () => {
      await preencherValido();
      preencher({ Logradouro: '   ' });
      salvar();

      expect(erroDe('Logradouro')).toBe('Campo obrigatório');
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('não acusa erro antes de a pessoa mexer, e acusa todos ao salvar', () => {
      expect(tela().querySelectorAll('.erro')).toHaveLength(0);
      salvar();

      for (const rotulo of Object.keys(OBRIGATORIOS)) {
        expect(erroDe(rotulo), rotulo).toBe('Campo obrigatório');
      }
      expect(erroDe('Complemento')).toBe('');
      expect(erroDasFotos()).toBe('Inclua ao menos uma foto');
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it.each([
      ['Valor do aluguel', '1234.10', 'Use vírgula para os centavos, como em 1.234,10'],
      ['Valor do aluguel', '0,00', 'Informe um valor maior que zero'],
      ['Valor do aluguel', '10000000000', 'Use até 10 dígitos antes da vírgula'],
      ['CEP', '0100-000', 'Informe um CEP com 8 dígitos'],
      ['Quartos', '-1', 'Informe um número inteiro, zero ou mais'],
      ['Quartos', '1,5', 'Informe um número inteiro, zero ou mais'],
      ['Área', '0', 'Informe um valor maior que zero'],
      ['Número', '12345678901', 'Use até 10 caracteres'],
    ])('recusa %s = %s', async (rotulo, valor, mensagem) => {
      await preencherValido();
      preencher({ [rotulo]: valor });
      salvar();

      expect(erroDe(rotulo)).toBe(mensagem);
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('CA06: mostra a orientação de reativar e mantém o que foi digitado', async () => {
      const mensagem = 'Este endereço já está cadastrado em um imóvel inativo. Reative-o.';
      await preencherValido();
      salvar();
      (await pedidoDeCadastro()).flush(
        recusa('ENDERECO_DUPLICADO', mensagem, { imovelInativo: true }),
      );

      await ate(() => expect(texto()).toContain(mensagem));
      expect(controle('Logradouro').value).toBe('Rua São João');
      expect(botaoSalvar().disabled).toBe(false);
      expect(navegar).not.toHaveBeenCalled();
    });

    it('RN02: mostra no campo o erro que só a API percebeu', async () => {
      await preencherValido();
      salvar();
      const campos = [{ campo: 'cidade', mensagem: 'Cidade recusada' }];
      (await pedidoDeCadastro()).flush(recusa('DADOS_INVALIDOS', 'Confira', { campos }));

      await ate(() => expect(erroDe('Cidade')).toBe('Cidade recusada'));
      preencher({ Cidade: 'Campinas' });
      expect(erroDe('Cidade')).toBe('');
    });

    it('não envia duas vezes enquanto salva', async () => {
      await preencherValido();
      salvar();
      expect(botaoSalvar().disabled).toBe(true);
      expect(botaoSalvar().textContent).toContain('Salvando');
      tela()
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));

      (await pedidoDeCadastro()).networkError(new Error('sem conexão'));
      await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
      expect(botaoSalvar().disabled).toBe(false);

      // A foto já aceita não sobe de novo na segunda tentativa: não há outro pedido para /fotos.
      salvar();
      const pedido = await vi.waitFor(() => api.expectOne(CADASTRAR_IMOVEL));
      expect(pedido.operation.variables).toMatchObject({ dados: { fotos: ['nova'] } });
      pedido.flushData({ cadastrarImovel: IMOVEL });
      await ate(() => expect(navegar).toHaveBeenCalled());
    });
  });

  describe('fotos', () => {
    beforeEach(async () => {
      fixture.detectChanges();
      await preencherValido();
    });

    it('CA10: sem foto, mostra o motivo e não envia', () => {
      removerFoto(1);
      salvar();

      expect(erroDasFotos()).toBe('Inclua ao menos uma foto');
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('CA13: envia as fotos na ordem escolhida', async () => {
      escolherFotos(jpg('b.jpg'), jpg('c.jpg'));
      expect(fotos()).toEqual(['blob:1', 'blob:2', 'blob:3']);
      expect(tela().querySelector('app-fotos-do-imovel li')!.textContent).toContain('Capa');

      salvar();
      await aceitarFoto('a');
      await aceitarFoto('b');
      await aceitarFoto('c');
      const pedido = await vi.waitFor(() => api.expectOne(CADASTRAR_IMOVEL));
      expect(pedido.operation.variables).toMatchObject({ dados: { fotos: ['a', 'b', 'c'] } });
    });

    it('envia também a foto incluída enquanto as outras sobem', async () => {
      salvar();
      escolherFotos(jpg('b.jpg'));
      await aceitarFoto('a');
      await aceitarFoto('b');

      const pedido = await vi.waitFor(() => api.expectOne(CADASTRAR_IMOVEL));
      expect(pedido.operation.variables).toMatchObject({ dados: { fotos: ['a', 'b'] } });
    });

    it('CA11: mostra qual arquivo a API recusou, mantém os campos e não grava', async () => {
      escolherFotos(jpg('texto.jpg'));
      salvar();
      await aceitarFoto('a');
      const message = 'Use uma foto em JPEG, PNG ou WebP.';
      await ate(() =>
        http
          .expectOne('/fotos')
          .flush({ codigo: 'FOTO_INVALIDA', message }, { status: 400, statusText: 'Bad Request' }),
      );

      await ate(() => expect(texto()).toContain(`texto.jpg: ${message}`));
      api.expectNone(CADASTRAR_IMOVEL);
      expect(controle('Logradouro').value).toBe('Rua São João');

      // Removendo a recusada, dá para salvar sem reenviar a que já foi aceita.
      await ate(() => expect(botaoSalvar().disabled).toBe(false));
      removerFoto(2);
      salvar();
      const pedido = await vi.waitFor(() => api.expectOne(CADASTRAR_IMOVEL));
      expect(pedido.operation.variables).toMatchObject({ dados: { fotos: ['a'] } });
    });

    it.each([
      ['formato', new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }), 'JPEG, PNG ou WebP'],
      [
        'tamanho',
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'a.jpg', { type: 'image/jpeg' }),
        'até 5 MB',
      ],
    ])('RN11: avisa o %s inválido já na escolha', (_nome, arquivo, motivo) => {
      escolherFotos(arquivo);
      expect(texto()).toContain(`${arquivo.name}: Use uma foto`);
      expect(texto()).toContain(motivo);

      salvar();
      expect(erroDasFotos()).toContain('Remova as fotos recusadas');
    });

    it('CA12: não envia mais de 10', () => {
      escolherFotos(...Array.from({ length: 10 }, (_, i) => jpg(`${i}.jpg`)));
      salvar();

      expect(erroDasFotos()).toBe('Use até 10 fotos');
    });

    it('CA07: sessão vencida durante o envio leva ao login', async () => {
      salvar();
      await ate(() =>
        http
          .expectOne('/fotos')
          .flush(
            { codigo: 'NAO_AUTENTICADO', message: 'Entre' },
            { status: 401, statusText: 'Unauthorized' },
          ),
      );

      await ate(() => expect(navegar).toHaveBeenCalledWith('/entrar'));
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('libera a memória das miniaturas ao remover e ao sair da tela', () => {
      escolherFotos(jpg('b.jpg'));
      removerFoto(1);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
      fixture.destroy();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');
    });
  });

  describe('UF e cidade', () => {
    beforeEach(() => fixture.detectChanges());

    const opcoes = () =>
      [...tela().querySelectorAll('[role=option]')].map((opcao) => opcao.textContent!.trim());

    it('CA27: a UF vem antes, libera a cidade e a lista filtra sem acento', async () => {
      const rotulos = [...tela().querySelectorAll('.rotulo')].map((r) => r.textContent!.trim());
      expect(rotulos.indexOf('UF')).toBeLessThan(rotulos.indexOf('Cidade'));
      expect(controle('Cidade').disabled).toBe(true);

      preencher({ UF: 'RJ' });
      await carregarCidades('RJ');
      expect(controle('Cidade').disabled).toBe(false);
      preencher({ Cidade: 'nova igu' });
      expect(opcoes()).toEqual(['Nova Iguaçu']);
    });

    it('CA28: recusa cidade fora da lista', async () => {
      await preencherValido();
      preencher({ UF: 'RJ' });
      await carregarCidades('RJ');
      preencher({ Cidade: 'Belo Horizonte' });
      salvar();

      expect(erroDe('Cidade')).toBe('Escolha uma cidade da lista');
      http.expectNone('/fotos');
    });

    it('CA29: trocar a UF limpa a cidade e troca a lista', async () => {
      preencher({ UF: 'RJ' });
      await carregarCidades('RJ');
      preencher({ Cidade: 'Nova Iguaçu' });
      controle('Cidade').dispatchEvent(new Event('blur'));
      preencher({ UF: 'MG' });
      await carregarCidades('MG');

      expect(controle('Cidade').value).toBe('');
      controle('Cidade').click();
      fixture.detectChanges();
      expect(opcoes()).toEqual(CIDADES.MG);
    });

    it('CA30: com o serviço fora do ar, avisa e aceita texto livre', async () => {
      preencher(OBRIGATORIOS);
      await ate(() =>
        http
          .expectOne((pedido) => pedido.url.endsWith('/SP/municipios'))
          .error(new ProgressEvent('error')),
      );
      await ate(() => expect(texto()).toContain('Não foi possível carregar as cidades'));

      preencher({ Cidade: 'São Paulo' });
      escolherFotos(jpg());
      salvar();
      const pedido = await pedidoDeCadastro();
      expect(pedido.operation.variables).toMatchObject({ dados: { cidade: 'São Paulo' } });
    });

    it('não salva enquanto a lista carrega', async () => {
      preencher(OBRIGATORIOS);
      preencher({ Cidade: 'São Paulo' });
      escolherFotos(jpg());
      salvar();
      expect(erroDe('Cidade')).toBe('Aguarde a lista de cidades carregar');

      await carregarCidades('SP');
      expect(erroDe('Cidade')).toBe('');
    });
  });

  describe('edição', () => {
    async function abrir(imovel: Imovel): Promise<void> {
      fixture.componentRef.setInput('id', imovel.id);
      await ate(() => {
        const pedido = api.expectOne(MEU_IMOVEL);
        expect(pedido.operation.variables).toEqual({ id: imovel.id });
        pedido.flushData({ meuImovel: imovel });
      });
      await ate(() => expect(texto()).not.toContain('Carregando imóvel'));
      if (imovel.ativo) await carregarCidades('SP');
    }

    it('CA09: abre preenchido e envia todos os dados com o novo valor', async () => {
      await abrir(IMOVEL);
      expect(controle('Tipo').value).toBe('APARTAMENTO');
      expect(controle('CEP').value).toBe('01000-000');
      expect(controle('Valor do aluguel').value).toBe('1234,10');
      expect(controle('UF').value).toBe('SP');
      expect(controle('Cidade').value).toBe('São Paulo');
      expect(fotos()).toEqual(['/fotos/f1']);
      expect(controle('Quartos').value).toBe('2');

      preencher({ 'Valor do aluguel': '1.500' });
      salvar();
      const pedido = await vi.waitFor(() => api.expectOne(EDITAR_IMOVEL));
      expect(pedido.operation.variables).toEqual({
        id: 'a1',
        dados: {
          tipo: 'APARTAMENTO',
          cep: '01000-000',
          logradouro: 'Rua São João',
          numero: '10',
          complemento: 'Apto 2',
          bairro: 'Centro',
          cidade: 'São Paulo',
          uf: 'SP',
          valorAluguel: '1500',
          quartos: 2,
          areaM2: '72.50',
          descricao: null,
          fotos: ['f1'],
        },
      });
      pedido.flushData({ editarImovel: IMOVEL });
      await ate(() => expect(navegar).toHaveBeenCalledWith('/meus-imoveis'));
    });

    it('CA10: avisa que o endereço é de outro imóvel', async () => {
      await abrir(IMOVEL);
      preencher({ Número: '20' });
      salvar();
      (await vi.waitFor(() => api.expectOne(EDITAR_IMOVEL))).flush(
        recusa('ENDERECO_DUPLICADO', 'Este endereço já está cadastrado.'),
      );

      await ate(() => expect(texto()).toContain('Este endereço já está cadastrado.'));
      expect(controle('Número').value).toBe('20');
    });

    const editado = async () =>
      (await vi.waitFor(() => api.expectOne(EDITAR_IMOVEL))).operation.variables;

    it('CA14: remove uma foto, e não deixa remover a última', async () => {
      await abrir({ ...IMOVEL, fotos: [FOTO, { ...FOTO, id: 'f2', url: '/fotos/f2' }] });
      removerFoto(1);
      salvar();
      expect(await editado()).toMatchObject({ dados: { fotos: ['f2'] } });

      await ate(() => expect(texto()).toContain('Remover'));
      removerFoto(1);
      expect(erroDasFotos()).toBe('Inclua ao menos uma foto');
    });

    it('CA15: imóvel anterior às fotos é alterado sem enviar foto', async () => {
      await abrir({ ...IMOVEL, fotos: [] });
      preencher({ 'Valor do aluguel': '1.500' });
      salvar();

      expect(await editado()).toMatchObject({ dados: { valorAluguel: '1500', fotos: [] } });
    });

    it('CA31: mantém a cidade gravada que não está na lista', async () => {
      await abrir({ ...IMOVEL, cidade: 'Sao Paulo de Antes' });
      preencher({ 'Valor do aluguel': '1.500' });
      salvar();

      expect(await editado()).toMatchObject({ dados: { cidade: 'Sao Paulo de Antes' } });
    });

    it('RN10: imóvel inativo mostra o aviso no lugar do formulário', async () => {
      await abrir({ ...IMOVEL, ativo: false });

      expect(texto()).toContain('Este imóvel está inativo. Reative-o');
      expect(tela().querySelector('form')).toBeNull();
    });

    it('avisa quando o imóvel não existe', async () => {
      fixture.componentRef.setInput('id', 'nao-existe');
      await ate(() =>
        api.expectOne(MEU_IMOVEL).flush(recusa('IMOVEL_NAO_ENCONTRADO', 'Imóvel não encontrado.')),
      );

      await ate(() => expect(texto()).toContain('Imóvel não encontrado.'));
      expect(tela().querySelector('form')).toBeNull();
    });
  });
});
