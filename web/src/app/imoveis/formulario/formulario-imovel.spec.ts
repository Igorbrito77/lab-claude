import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { GoogleMaps } from '../../comum/mapa/google-maps';
import { GoogleMapsFalso, RESULTADOS } from '../../comum/mapa/google.exemplo';
import { Resultado } from '../../comum/mapa/localizacao.service';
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
const VIACEP = 'https://viacep.com.br/ws/';
/** Respostas como o ViaCEP devolve. */
const CEPS = {
  '01001000': { logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' },
  '01310100': {
    logradouro: 'Avenida Paulista',
    bairro: 'Bela Vista',
    localidade: 'São Paulo',
    uf: 'SP',
  },
  // Vale para a cidade inteira.
  '35620000': { logradouro: '', bairro: '', localidade: 'Abaeté', uf: 'MG' },
};
const jpg = (nome = 'casa.jpg') => new File(['foto'], nome, { type: 'image/jpeg' });

describe('FormularioImovel', () => {
  let api: ApolloTestingController;
  let http: HttpTestingController;
  let google: GoogleMapsFalso;
  let fixture: ComponentFixture<FormularioImovel>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    // Sem mapa, o cadastro tem de funcionar (CA18 da 004). Só os testes do mapa o ligam.
    google = new GoogleMapsFalso();
    google.disponivel.set(false);
    await TestBed.configureTestingModule({
      imports: [FormularioImovel, ApolloTestingModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleMaps, useValue: google },
      ],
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
    vi.useRealTimers();
    try {
      // Preencher o CEP sempre dispara a busca. Só os testes dela respondem.
      http.match(({ url }) => url.startsWith(VIACEP));
      api.verify();
      http.verify();
    } finally {
      // Sem isto, um teste que falha aqui derruba os seguintes.
      TestBed.resetTestingModule();
    }
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  /** Para onde a tela mandou a pessoa, ou null se ela continua nela. */
  const destino = () => navegar.mock.lastCall?.[0]?.toString() ?? null;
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

  const pedidoDoCep = (cep: string) => http.expectOne(`${VIACEP}${cep}/json/`);

  /** Digita o CEP e responde às buscas do endereço e das cidades da UF. */
  async function digitarCep(cep: keyof typeof CEPS): Promise<void> {
    preencher({ CEP: cep });
    expect(texto()).toContain('Buscando endereço...');
    const resposta = CEPS[cep];
    pedidoDoCep(cep).flush(resposta);
    http
      .match(({ url }) => url.endsWith(`/${resposta.uf}/municipios`))
      .forEach((pedido) =>
        pedido.flush(CIDADES[resposta.uf as keyof typeof CIDADES].map((nome) => ({ nome }))),
      );
    await ate(() => expect(texto()).not.toContain('Buscando endereço...'));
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

  async function abrirEdicao(imovel: Imovel): Promise<void> {
    fixture.componentRef.setInput('id', imovel.id);
    await ate(() => {
      const pedido = api.expectOne(MEU_IMOVEL);
      expect(pedido.operation.variables).toEqual({ id: imovel.id });
      pedido.flushData({ meuImovel: imovel });
    });
    await ate(() => expect(texto()).not.toContain('Carregando imóvel'));
    if (imovel.ativo) await carregarCidades('SP');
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
      await ate(() => expect(destino()).toBe('/meus-imoveis'));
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

  describe('endereço pelo CEP', () => {
    beforeEach(() => fixture.detectChanges());

    const endereco = () =>
      ['Logradouro', 'Bairro', 'UF', 'Cidade'].map((rotulo) => controle(rotulo).value);

    it('CA01: preenche logradouro, bairro, UF e cidade, e mantém número e complemento', async () => {
      preencher({ Número: '10', Complemento: 'Apto 2' });
      await digitarCep('01001000');

      expect(endereco()).toEqual(['Praça da Sé', 'Sé', 'SP', 'São Paulo']);
      expect(controle('Número').value).toBe('10');
      expect(controle('Complemento').value).toBe('Apto 2');
      expect(erroDe('Cidade')).toBe('');
    });

    it('CA01, CA19: só busca com 8 dígitos, com ou sem hífen, e manda só o CEP', () => {
      preencher({ CEP: '01001-00' });
      http.expectNone(({ url }) => url.startsWith(VIACEP));

      preencher({ CEP: '01001-000' });
      const { request } = pedidoDoCep('01001000');
      expect(request.method).toBe('GET');
      expect(request.body).toBeNull();
      expect(request.urlWithParams).toBe(`${VIACEP}01001000/json/`);

      // Tirar o hífen não muda o CEP.
      preencher({ CEP: '01001000' });
      http.expectNone(({ url }) => url.startsWith(VIACEP));
    });

    it('CA02: substitui o que estava digitado, e o campo continua editável', async () => {
      preencher({ Logradouro: 'Rua errada' });
      await digitarCep('01001000');
      expect(controle('Logradouro').value).toBe('Praça da Sé');

      preencher({ Logradouro: 'Praça da Sé, lado par' });
      expect(controle('Logradouro').value).toBe('Praça da Sé, lado par');
    });

    it('CA03: CEP da cidade inteira limpa a rua e o bairro que vieram do anterior', async () => {
      await digitarCep('01001000');
      await digitarCep('35620000');

      expect(endereco()).toEqual(['', '', 'MG', 'Abaeté']);
    });

    it('CA04: CEP da cidade inteira mantém a rua que a pessoa digitou', async () => {
      await digitarCep('01001000');
      preencher({ Logradouro: 'Rua A' });
      await digitarCep('35620000');

      expect(endereco()).toEqual(['Rua A', '', 'MG', 'Abaeté']);
    });

    it('CA05: usa o nome da lista, ou deixa a cidade para escolher se não estiver nela', async () => {
      preencher({ CEP: '01001000' });
      pedidoDoCep('01001000').flush({ ...CEPS['01001000'], localidade: 'SAO PAULO' });
      await carregarCidades('SP');
      expect(controle('Cidade').value).toBe('São Paulo');

      preencher({ CEP: '01002000' });
      pedidoDoCep('01002000').flush({ ...CEPS['01001000'], localidade: 'Cidade Nova' });
      await ate(() => expect(controle('Cidade').value).toBe(''));
      expect(controle('UF').value).toBe('SP');
      expect(controle('Cidade').disabled).toBe(false);
    });

    it('RN04: com o IBGE fora do ar, vale o nome que veio com o CEP', async () => {
      preencher({ CEP: '35620000' });
      pedidoDoCep('35620000').flush(CEPS['35620000']);
      const falhar = () =>
        http
          .match(({ url }) => url.endsWith('/MG/municipios'))
          .forEach((pedido) => pedido.error(new ProgressEvent('error')));
      falhar();
      await ate(() => {
        falhar();
        expect(texto()).toContain('Não foi possível carregar as cidades');
      });

      expect(controle('Cidade').value).toBe('Abaeté');
    });

    it('CA07: CEP inexistente avisa, não muda nada e não impede salvar', async () => {
      await preencherValido();
      http.match(({ url }) => url.startsWith(VIACEP));
      const antes = endereco();
      preencher({ CEP: '99999-999' });
      pedidoDoCep('99999999').flush({ erro: 'true' });

      await ate(() => expect(texto()).toContain('CEP não encontrado'));
      expect(endereco()).toEqual(antes);
      salvar();
      expect((await pedidoDeCadastro()).operation.variables).toMatchObject({
        dados: { cep: '99999-999' },
      });
    });

    it('CA08: com o serviço fora do ar, avisa e deixa digitar', async () => {
      preencher({ CEP: '01001-000' });
      pedidoDoCep('01001000').error(new ProgressEvent('error'));
      await ate(() => expect(texto()).toContain('Não foi possível buscar o CEP'));

      await preencherValido();
      salvar();
      expect((await pedidoDeCadastro()).operation.variables).toMatchObject({
        dados: { logradouro: 'Rua São João' },
      });
    });

    it('CA09: só vale a resposta do último CEP', async () => {
      preencher({ CEP: '01001000' });
      const primeiro = pedidoDoCep('01001000');
      await digitarCep('35620000');

      expect(primeiro.cancelled).toBe(true);
      expect(endereco()).toEqual(['', '', 'MG', 'Abaeté']);
    });
  });

  describe('mapa', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      google.disponivel.set(true);
    });

    const VAZIO = 'Preencha o endereço para ver o mapa';
    const noGoogle = ({ url }: { url: string }) => url.includes('googleapis.com');
    async function esperar(ms: number): Promise<void> {
      await vi.advanceTimersByTimeAsync(ms);
      fixture.detectChanges();
    }
    const responderAoGoogle = (resultado: Resultado) => {
      const pedido = http.expectOne(noGoogle);
      pedido.flush({ results: [resultado] });
      return pedido.request.params;
    };
    const SO_A_RUA: Resultado = {
      ...RESULTADOS.paulista1000,
      types: ['route'],
      addressComponents: RESULTADOS.paulista1000.addressComponents.filter(
        ({ types }) => !types.includes('street_number'),
      ),
    };

    it('CA11: pede o endereço e não chama o Google enquanto faltar UF ou cidade', async () => {
      fixture.detectChanges();
      preencher({ Logradouro: 'Avenida Paulista', Número: '1000', UF: 'SP' });
      await carregarCidades('SP');
      await esperar(1500);
      expect(texto()).toContain(VAZIO);

      // Nome de cidade ainda pela metade.
      preencher({ Cidade: 'São Pau' });
      await esperar(1500);
      expect(texto()).toContain(VAZIO);
      http.expectNone(noGoogle);
    });

    it('CA12, CA19: muda uma vez só quando a pessoa para de digitar', async () => {
      fixture.detectChanges();
      preencher({ Complemento: 'Apto 2', 'Valor do aluguel': '1.234,10' });
      await digitarCep('01310100');
      await esperar(1000);
      responderAoGoogle(SO_A_RUA);
      await ate(() => expect(texto()).toContain('Localização aproximada'));

      for (const numero of ['1', '10', '100', '1000']) {
        preencher({ Número: numero });
        await esperar(500);
        http.expectNone(noGoogle);
      }
      await esperar(500);
      const parametros = responderAoGoogle(RESULTADOS.paulista1000);
      expect(parametros.get('address.addressLines')).toBe('Avenida Paulista, 1000');
      expect(parametros.toString()).not.toMatch(/Apto|1\.?234/);
      await ate(() => expect(google.marcador()).toEqual({ lat: -23.5646946, lng: -46.6517849 }));
      expect(google.mapas).toHaveLength(1);

      // Outros campos não mexem no mapa.
      preencher({ Quartos: '2' });
      await esperar(1500);
      http.expectNone(noGoogle);
    });

    it('CA14: o endereço gravado é o digitado, e não o que o Google devolveu', async () => {
      fixture.detectChanges();
      await preencherValido();
      preencher({ Logradouro: 'Av. Paulista', Número: '1000' });
      await esperar(1000);
      responderAoGoogle(RESULTADOS.paulista1000);
      await ate(() => expect(google.marcador()).not.toBeNull());
      google.mapas[0].desenhar();

      salvar();
      expect((await pedidoDeCadastro()).operation.variables).toMatchObject({
        dados: { logradouro: 'Av. Paulista', numero: '1000', bairro: 'Centro', cep: '01000-000' },
      });
    });

    it('CA18: sem mapa, avisa e deixa cadastrar', async () => {
      google.disponivel.set(false);
      fixture.detectChanges();
      expect(texto()).toContain('Mapa indisponível no momento');

      await preencherValido();
      await esperar(1500);
      http.expectNone(noGoogle);
      salvar();
      await pedidoDeCadastro();
    });

    it('RN11: a edição abre com o endereço gravado no mapa', async () => {
      await abrirEdicao({ ...IMOVEL, logradouro: 'Avenida Paulista', numero: '1000' });
      await esperar(1000);

      responderAoGoogle(RESULTADOS.paulista1000);
      await ate(() => expect(google.marcador()).not.toBeNull());
    });
  });

  describe('edição', () => {
    it('CA09: abre preenchido e envia todos os dados com o novo valor', async () => {
      await abrirEdicao(IMOVEL);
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
      await ate(() => expect(destino()).toBe('/meus-imoveis'));
    });

    it('CA18 da 005: salvar e cancelar voltam para a lista com os filtros', async () => {
      navegar.mockRestore();
      await TestBed.inject(Router).navigateByUrl('/?tipo=APARTAMENTO');
      navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await abrirEdicao(IMOVEL);
      const cancelar = [...tela().querySelectorAll('a')].find(
        (link) => link.textContent!.trim() === 'Cancelar',
      )!;
      expect(cancelar.getAttribute('href')).toBe('/meus-imoveis?tipo=APARTAMENTO');

      salvar();
      const pedido = await vi.waitFor(() => api.expectOne(EDITAR_IMOVEL));
      pedido.flushData({ editarImovel: IMOVEL });
      await ate(() => expect(destino()).toBe('/meus-imoveis?tipo=APARTAMENTO'));
    });

    it('CA06 da 004: não busca o CEP ao abrir, nem se ele só mudar de formato', async () => {
      await abrirEdicao(IMOVEL);
      preencher({ CEP: '01000000' });
      preencher({ CEP: '0100000' });
      preencher({ CEP: '01000-000' });

      http.expectNone(({ url }) => url.startsWith(VIACEP));
      expect(controle('Logradouro').value).toBe('Rua São João');
    });

    it('CA10: avisa que o endereço é de outro imóvel', async () => {
      await abrirEdicao(IMOVEL);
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
      await abrirEdicao({ ...IMOVEL, fotos: [FOTO, { ...FOTO, id: 'f2', url: '/fotos/f2' }] });
      removerFoto(1);
      salvar();
      expect(await editado()).toMatchObject({ dados: { fotos: ['f2'] } });

      await ate(() => expect(texto()).toContain('Remover'));
      removerFoto(1);
      expect(erroDasFotos()).toBe('Inclua ao menos uma foto');
    });

    it('CA15: imóvel anterior às fotos é alterado sem enviar foto', async () => {
      await abrirEdicao({ ...IMOVEL, fotos: [] });
      preencher({ 'Valor do aluguel': '1.500' });
      salvar();

      expect(await editado()).toMatchObject({ dados: { valorAluguel: '1500', fotos: [] } });
    });

    it('CA31: mantém a cidade gravada que não está na lista', async () => {
      await abrirEdicao({ ...IMOVEL, cidade: 'Sao Paulo de Antes' });
      preencher({ 'Valor do aluguel': '1.500' });
      salvar();

      expect(await editado()).toMatchObject({ dados: { cidade: 'Sao Paulo de Antes' } });
    });

    it('RN10: imóvel inativo mostra o aviso no lugar do formulário', async () => {
      await abrirEdicao({ ...IMOVEL, ativo: false });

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
