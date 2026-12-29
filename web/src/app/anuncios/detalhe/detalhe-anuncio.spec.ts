import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { GoogleMaps } from '../../comum/mapa/google-maps';
import { GoogleMapsFalso, PAULISTA_1000, RESULTADOS } from '../../comum/mapa/google.exemplo';
import { ANUNCIO_ABERTO as EXEMPLO, FOTO, PROPRIETARIO } from '../../imoveis/imovel.exemplo';
import { AnuncioAberto } from '../../imoveis/imovel.model';
import { REGISTRAR_INTERESSE } from '../anuncios.mutation';
import { ANUNCIO } from '../anuncios.query';
import { InteressesEnviados } from '../interesses-enviados';
import { DetalheAnuncio } from './detalhe-anuncio';

const foto = (id: string) => ({ ...FOTO, id, url: `/fotos/${id}` });

describe('DetalheAnuncio', () => {
  let api: ApolloTestingController;
  let google: GoogleMapsFalso;
  let fixture: ComponentFixture<DetalheAnuncio>;

  beforeEach(async () => {
    localStorage.clear();
    // Sem mapa, o resto da tela tem de funcionar (CA18 da 004). Só os testes do mapa o ligam.
    google = new GoogleMapsFalso();
    google.disponivel.set(false);
    await TestBed.configureTestingModule({
      imports: [DetalheAnuncio, ApolloTestingModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleMaps, useValue: google },
      ],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    entrarNaTela();
  });

  function entrarNaTela(): void {
    fixture = TestBed.createComponent(DetalheAnuncio);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
  }

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const recusa = (codigo: string, message: string, extra: object = {}) => ({
    errors: [{ message, extensions: { originalError: { codigo, message, ...extra } } }],
  });

  it('CA10 da 005: o link de volta mantém os filtros da lista', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { tipo: 'CASA' } });
    fixture.detectChanges();

    const volta = tela().querySelector('a')!;
    expect(volta.textContent).toContain('Voltar para a lista');
    expect(volta.getAttribute('href')).toBe('/imoveis?tipo=CASA');
  });

  async function abrir(mudanca: Partial<AnuncioAberto> = {}): Promise<void> {
    await ate(() => {
      const pedido = api.expectOne(ANUNCIO);
      expect(pedido.operation.variables).toEqual({ id: 'a1' });
      pedido.flushData({ anuncio: { ...EXEMPLO, ...mudanca } });
    });
    await ate(() => expect(texto()).not.toContain('Carregando imóvel'));
  }

  function clicar(rotulo: string): void {
    const botao = [...tela().querySelectorAll('button')].find(
      (elemento) =>
        elemento.getAttribute('aria-label') === rotulo || elemento.textContent!.trim() === rotulo,
    );
    botao!.click();
    fixture.detectChanges();
  }

  describe('informações e galeria', () => {
    const grande = () => tela().querySelector('.principal img')!.getAttribute('src');

    it('CA13, CA19, CA16 da 004: mostra as fotos na ordem, as informações e "Alugar"', async () => {
      await abrir({
        descricao: 'Reformado',
        fotos: [foto('c'), foto('a'), foto('b')],
      });

      const miniaturas = [...tela().querySelectorAll('app-galeria li img')];
      expect(miniaturas.map((img) => img.getAttribute('src'))).toEqual([
        '/fotos/c',
        '/fotos/a',
        '/fotos/b',
      ]);
      expect(grande()).toBe('/fotos/c');
      for (const parte of [
        'Apartamento em Centro - São Paulo/SP',
        'R$ 1.234,10 por mês',
        'Rua São João, 10',
        'Centro, São Paulo/SP',
        'Quartos 2',
        'Área 72,5 m²',
        'Reformado',
        'Alugar',
      ]) {
        expect(texto()).toContain(parte);
      }
    });

    it('mostra endereço, preço, galeria e detalhes, nessa ordem', async () => {
      await abrir({ descricao: 'Reformado' });

      const partes = ['.endereco', '.valor', 'app-galeria', 'section'].map((seletor) =>
        tela().querySelector(seletor)!,
      );
      partes.slice(1).forEach((parte, i) => {
        const posicao = partes[i].compareDocumentPosition(parte);
        expect(posicao & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      });
      expect(partes[0].textContent!.replace(/\s+/g, ' ').trim()).toBe(
        'Rua São João, 10 - Centro, São Paulo/SP',
      );
      const detalhes = partes[3].textContent!.replace(/\s+/g, ' ');
      expect(detalhes).toContain('Detalhes da acomodação');
      expect(detalhes).toContain('Quartos 2');
      expect(detalhes).toContain('Área 72,5 m²');
      expect(detalhes).toContain('Reformado');
    });

    it('mostra só a medida que foi informada', async () => {
      await abrir({ quartos: null });

      const medidas = [...tela().querySelectorAll('.medidas li')];
      expect(medidas.map((item) => item.textContent!.trim())).toEqual(['Área 72,5 m²']);
    });

    it('sem medidas nem descrição, não mostra o título dos detalhes', async () => {
      await abrir({ quartos: null, areaM2: null, descricao: null });

      expect(texto()).not.toContain('Detalhes da acomodação');
    });

    it('troca a foto pelas miniaturas e pelas setas, dando a volta', async () => {
      await abrir({ fotos: [foto('a'), foto('b'), foto('c')] });

      clicar('Ver foto 2');
      expect(grande()).toBe('/fotos/b');
      expect(texto()).toContain('Foto 2 de 3');
      clicar('Próxima foto');
      clicar('Próxima foto');
      expect(grande()).toBe('/fotos/a');
      clicar('Foto anterior');
      expect(grande()).toBe('/fotos/c');
    });

    it('CA15: sem foto, mostra a imagem padrão e nenhum controle', async () => {
      await abrir({ fotos: [] });

      expect(grande()).toBe('/sem-foto.svg');
      expect(tela().querySelectorAll('app-galeria button')).toHaveLength(0);
    });

    it('CA20: imóvel indisponível tem aviso e volta para a listagem', async () => {
      await ate(() =>
        api.expectOne(ANUNCIO).flush(recusa('IMOVEL_INDISPONIVEL', 'Não está mais disponível.')),
      );

      await ate(() => expect(texto()).toContain('não está mais disponível'));
      expect(tela().querySelector('a')!.getAttribute('href')).toBe('/imoveis');
      expect(texto()).not.toContain('Alugar');
    });

    it('falha de conexão não é confundida com imóvel indisponível', async () => {
      await ate(() => api.expectOne(ANUNCIO).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar o imóvel.'));

      clicar('Tentar de novo');
      await abrir();
      expect(texto()).toContain('Alugar');
    });
  });

  describe('mapa', () => {
    it('CA16 da 004: marca o endereço do imóvel, sem usar complemento nem CEP', async () => {
      google.disponivel.set(true);
      await abrir(PAULISTA_1000);
      const pedido = TestBed.inject(HttpTestingController).expectOne(() => true);
      expect(pedido.request.params.get('address.addressLines')).toBe('Avenida Paulista, 1000');
      expect(pedido.request.params.has('address.postalCode')).toBe(false);
      pedido.flush({ results: [RESULTADOS.paulista1000] });

      await ate(() => expect(google.marcador()).toEqual({ lat: -23.5646946, lng: -46.6517849 }));
    });

    it('CA18 da 004: sem mapa, avisa e mantém o "Alugar"', async () => {
      await abrir();

      expect(texto()).toContain('Mapa indisponível no momento');
      clicar('Alugar');
      expect(tela().querySelector('form')).not.toBeNull();
    });
  });

  describe('conversa (spec 009)', () => {
    const conversar = () =>
      [...tela().querySelectorAll('a')].find(
        (link) => link.textContent!.trim() === 'Conversar com o proprietário',
      );
    const icone = () => tela().querySelector('app-secao-proprietario app-link-conversa a');

    it('CA01: quem não é o dono conversa ao lado de "Alugar", tenha ou não enviado interesse', async () => {
      await abrir();
      expect(conversar()!.getAttribute('href')).toBe('/imoveis/a1/conversa');
      expect(conversar()!.closest('.acao')!.textContent).toContain('Alugar');

      clicar('Alugar');
      expect(conversar()).toBeDefined();
      TestBed.inject(InteressesEnviados).incluir('a1');
      entrarNaTela();
      await abrir();
      expect(texto()).toContain('Requisição já feita');
      expect(conversar()).toBeDefined();
    });

    it('CA01: o dono não conversa consigo mesmo', async () => {
      await abrir({ meu: true });
      expect(conversar()).toBeUndefined();
      expect(icone()).toBeNull();
    });

    it('o ícone depois do telefone do proprietário abre a mesma conversa', async () => {
      await abrir({ proprietario: { ...PROPRIETARIO, telefone: '31999990000' } });
      expect(icone()!.getAttribute('href')).toBe('/imoveis/a1/conversa');
      expect(icone()!.getAttribute('aria-label')).toBe(`Conversar com ${PROPRIETARIO.nome}`);
      const [telefone, depois] = tela().querySelectorAll('app-secao-proprietario a');
      expect(telefone.getAttribute('href')).toMatch(/^tel:/);
      expect(depois).toBe(icone());
    });

    it('sem telefone, o ícone continua', async () => {
      await abrir({ proprietario: { ...PROPRIETARIO, telefone: null } });
      expect(texto()).not.toContain('Telefone:');
      expect(icone()).not.toBeNull();
    });
  });

  it('CA33: o dono vê o caminho para os candidatos, e não "Alugar"', async () => {
    await abrir({ meu: true });

    expect(texto()).toContain('Este imóvel é seu.');
    expect(texto()).not.toContain('Alugar');
    const link = [...tela().querySelectorAll('a')].find(
      (elemento) => elemento.textContent!.trim() === 'Ver candidatos',
    );
    // CA09 da 007
    expect(link!.getAttribute('href')).toBe('/candidatos?imovel=a1');
  });

  describe('proprietário (spec 006)', () => {
    const secao = () => tela().querySelector('app-secao-proprietario')!;
    /** Cada informação da seção, na ordem em que aparece. */
    const partes = () =>
      [...secao().querySelectorAll('h2, h3, li, p')].map((elemento) =>
        elemento.textContent!.replace(/\s+/g, ' ').trim(),
      );

    it('CA13: mostra o perfil completo no fim da tela', async () => {
      await abrir({
        proprietario: {
          ...PROPRIETARIO,
          nome: 'Rita Lima',
          telefone: '31999990000',
          apresentacao: 'Alugo há anos.',
          foto: foto('rita'),
          imoveisAtivos: 2,
        },
      });

      expect(partes()).toEqual([
        'Proprietário',
        'Rita Lima',
        'Anuncia desde novembro de 2026',
        '2 imóveis anunciados',
        'Telefone: (31) 99999-0000',
        'Alugo há anos.',
      ]);
      const retrato = secao().querySelector('img')!;
      expect(retrato.getAttribute('src')).toBe('/fotos/rita');
      expect(retrato.alt).toBe('Foto de Rita Lima');
      expect(secao().nextElementSibling).toBeNull();
    });

    it('CA14: sem foto, telefone nem apresentação, mostra a inicial e omite o resto', async () => {
      await abrir();

      expect(secao().querySelector('img')).toBeNull();
      expect(secao().querySelector('app-retrato')!.textContent!.trim()).toBe('P');
      expect(partes()).toEqual([
        'Proprietário',
        'Pancho',
        'Anuncia desde novembro de 2026',
        '1 imóvel anunciado',
      ]);
    });

    it('CA15: a apresentação mantém os parágrafos e mostra código como texto', async () => {
      const apresentacao = 'Primeiro parágrafo.\n\nSegundo, com <b>oi</b>.';
      await abrir({ proprietario: { ...PROPRIETARIO, apresentacao } });

      const paragrafo = secao().querySelector<HTMLElement>('.apresentacao')!;
      expect(paragrafo.textContent).toBe(apresentacao);
      expect(paragrafo.children).toHaveLength(0);
      expect(getComputedStyle(paragrafo).whiteSpace).toBe('pre-line');
    });

    it('RN14: o dono vê a mesma seção', async () => {
      await abrir({ meu: true });

      expect(partes()).toContain('Pancho');
    });
  });

  describe('interesse', () => {
    const VALIDOS = { Nome: 'Rita', Telefone: '(31) 99999-0000', 'E-mail': 'rita@example.com' };

    const campo = (rotulo: string) =>
      [...tela().querySelectorAll<HTMLElement>('app-campo')].find((elemento) =>
        elemento.querySelector('.rotulo')!.textContent!.trim().startsWith(rotulo),
      )!;
    const erroDe = (rotulo: string) => campo(rotulo).querySelector('.erro')?.textContent ?? '';

    function enviar(valores: Record<string, string>): void {
      for (const [rotulo, valor] of Object.entries(valores)) {
        const elemento = campo(rotulo).querySelector<HTMLInputElement>('input, textarea')!;
        elemento.value = valor;
        elemento.dispatchEvent(new Event('input', { bubbles: true }));
      }
      fixture.detectChanges();
      tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      fixture.detectChanges();
    }

    beforeEach(async () => {
      await abrir();
      clicar('Alugar');
    });

    it('CA23: envia sem login, com a mensagem vazia, e confirma', async () => {
      enviar(VALIDOS);
      const pedido = api.expectOne(REGISTRAR_INTERESSE);
      expect(pedido.operation.variables).toEqual({
        imovelId: 'a1',
        dados: {
          nome: 'Rita',
          telefone: '(31) 99999-0000',
          email: 'rita@example.com',
          mensagem: null,
        },
      });
      pedido.flushData({ registrarInteresse: true });

      await ate(() => expect(texto()).toContain('O proprietário recebeu seus dados'));
      expect(tela().querySelector('form')).toBeNull();
    });

    async function conferirBloqueioNaVolta(): Promise<void> {
      fixture.destroy();
      entrarNaTela();
      await abrir();
      const alugar = tela().querySelector('button[aria-disabled=true]')!;
      expect(alugar.textContent!.trim()).toBe('Alugar');
      const dica = tela().querySelector(`#${alugar.getAttribute('aria-describedby')}`)!;
      expect(dica.textContent).toBe('Requisição já feita');
      clicar('Alugar');
      expect(tela().querySelector('form')).toBeNull();
    }

    it('CA35: depois do envio, "Alugar" fica bloqueado com o motivo', async () => {
      enviar(VALIDOS);
      api.expectOne(REGISTRAR_INTERESSE).flushData({ registrarInteresse: true });
      await ate(() => expect(texto()).toContain('Pedido enviado.'));

      await conferirBloqueioNaVolta();
    });

    it('CA34, CA35: pedido feito em outro navegador é recusado e passa a bloquear', async () => {
      enviar(VALIDOS);
      const mensagem = 'Requisição já feita: este e-mail já foi enviado neste imóvel.';
      api.expectOne(REGISTRAR_INTERESSE).flush(recusa('INTERESSE_REPETIDO', mensagem));
      await ate(() => expect(texto()).toContain(mensagem));
      expect(campo('E-mail').querySelector('input')!.value).toBe('rita@example.com');

      await conferirBloqueioNaVolta();
    });

    it('envio que falhou não bloqueia', async () => {
      enviar(VALIDOS);
      api.expectOne(REGISTRAR_INTERESSE).networkError(new Error('sem conexão'));
      await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));

      fixture.destroy();
      entrarNaTela();
      await abrir();
      expect(tela().querySelector('[aria-disabled]')).toBeNull();
    });

    it('CA24: nome só com espaços e telefone curto mostram o motivo e não enviam', () => {
      enviar({ ...VALIDOS, Nome: '   ', Telefone: '9999-0000' });

      expect(erroDe('Nome')).toBe('Campo obrigatório');
      expect(erroDe('Telefone')).toContain('com DDD');
      expect(erroDe('E-mail')).toBe('');
      api.expectNone(REGISTRAR_INTERESSE);
    });

    it.each(['rita', 'rita@', 'rita@example'])('recusa o e-mail %s', (email) => {
      enviar({ ...VALIDOS, 'E-mail': email });

      expect(erroDe('E-mail')).toBe('Informe um e-mail válido');
      api.expectNone(REGISTRAR_INTERESSE);
    });

    it('RN24: mostra no campo o erro que só a API percebeu', async () => {
      enviar(VALIDOS);
      const campos = [{ campo: 'email', mensagem: 'E-mail recusado' }];
      api.expectOne(REGISTRAR_INTERESSE).flush(recusa('DADOS_INVALIDOS', 'Confira', { campos }));

      await ate(() => expect(erroDe('E-mail')).toBe('E-mail recusado'));
    });

    it('CA25: avisa que o imóvel foi inativado e mantém o que foi digitado', async () => {
      enviar(VALIDOS);
      const mensagem = 'Este imóvel não está mais disponível.';
      api.expectOne(REGISTRAR_INTERESSE).flush(recusa('IMOVEL_INDISPONIVEL', mensagem));

      await ate(() => expect(texto()).toContain(mensagem));
      expect(campo('Nome').querySelector('input')!.value).toBe('Rita');
    });
  });
});
