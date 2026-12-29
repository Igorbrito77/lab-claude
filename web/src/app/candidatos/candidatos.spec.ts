import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { formatarDataHora } from '../comum/formato';
import { Posicao } from '../comum/paginacao/pagina';
import { emPagina } from '../comum/paginacao/pagina.exemplo';
import { IMOVEL } from '../imoveis/imovel.exemplo';
import { MEU_IMOVEL } from '../imoveis/imoveis.query';
import { MARCAR_COMO_LIDAS } from '../notificacoes/notificacoes.mutation';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { APARTAMENTO, CASA, JOSE, RITA, RITA_NO_APARTAMENTO } from './candidato.exemplo';
import { Candidatos } from './candidatos';
import {
  Candidato,
  CANDIDATOS,
  ConsultaDeCandidatos,
  ImovelComCandidatos,
  IMOVEIS_COM_CANDIDATOS,
} from './candidatos.query';

const TODOS = [RITA, JOSE, RITA_NO_APARTAMENTO];
const VISITA = '2026-12-25T15:00:00.000Z';

@Component({ template: 'outra tela' })
class OutraTela {}

describe('Candidatos', () => {
  let api: ApolloTestingController;
  let navegador: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [
        provideRouter(
          [
            { path: 'candidatos', component: Candidatos },
            { path: 'outra', component: OutraTela },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    api = TestBed.inject(ApolloTestingController);
    navegador = await RouterTestingHarness.create();
  });

  const tela = () => navegador.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const cartoes = () => [...tela().querySelectorAll('app-cartao-candidato')];
  const nomes = () =>
    cartoes().map((cartao) => cartao.querySelector('h2')!.firstChild!.textContent!.trim());
  const novos = () =>
    cartoes()
      .filter((cartao) => cartao.querySelector('.etiqueta.nova'))
      .map((cartao) => cartao.querySelector('h2')!.firstChild!.textContent!.trim());
  const quantidade = () => tela().querySelector('[role="status"]')!.textContent;
  const campoImovel = () => tela().querySelector('select')!;
  const link = (cartao: Element, comeco: string) =>
    cartao.querySelector<HTMLAnchorElement>(`a[href^="${comeco}"]`);
  const url = () => TestBed.inject(Router).url;

  /** Espera a tela chegar ao estado descrito. */
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      navegador.detectChanges();
      conferir();
    });

  /** Responde à consulta em aberto e devolve o que foi pedido à API. */
  async function responder(
    candidatos: Candidato[],
    posicao: Partial<Posicao> = {},
  ): Promise<ConsultaDeCandidatos> {
    let pedido!: ConsultaDeCandidatos;
    await ate(() => {
      const consulta = api.expectOne(CANDIDATOS);
      pedido = consulta.operation.variables as ConsultaDeCandidatos;
      consulta.flushData({ candidatos: { ...emPagina(candidatos, posicao), visita: VISITA } });
    });
    return pedido;
  }

  const responderOpcoes = (imoveis: ImovelComCandidatos[]) =>
    ate(() =>
      api.expectOne(IMOVEIS_COM_CANDIDATOS).flushData({
        imoveisComCandidatos: imoveis.map((imovel) => ({
          ...imovel,
          __typename: 'ImovelComCandidatos',
        })),
      }),
    );

  const responderImovel = (meuImovel: object) =>
    ate(() => {
      const consulta = api.expectOne(MEU_IMOVEL);
      expect(consulta.operation.variables).toEqual({ id: (meuImovel as { id: string }).id });
      consulta.flushData({ meuImovel: { ...IMOVEL, ...meuImovel } });
    });

  /** Abre a tela já respondida, com a casa e o apartamento entre as opções. */
  async function abrir(
    candidatos: Candidato[],
    endereco = '/candidatos',
    posicao: Partial<Posicao> = {},
    opcoes: ImovelComCandidatos[] = [CASA, APARTAMENTO],
  ): Promise<void> {
    await navegador.navigateByUrl(endereco, Candidatos);
    expect(await responder(candidatos, posicao)).toMatchObject({ pagina: 1, visita: undefined });
    await responderOpcoes(opcoes);
  }

  const abrirComLista = async (
    candidatos: Candidato[],
    endereco?: string,
    posicao?: Partial<Posicao>,
  ) => {
    await abrir(candidatos, endereco, posicao);
    if (endereco?.includes('imovel=casa')) await responderImovel(CASA);
    await ate(() => expect(cartoes().length).toBeGreaterThan(0));
  };

  function clicar(rotulo: string): void {
    [...tela().querySelectorAll('button')]
      .find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === rotulo)!
      .click();
    navegador.detectChanges();
  }

  function digitar(texto: string): void {
    const campo = tela().querySelector<HTMLInputElement>('input[type="search"]')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    navegador.detectChanges();
  }

  /** Digita e sai do campo, que busca sem esperar. */
  function buscar(texto: string): void {
    digitar(texto);
    tela().querySelector('input[type="search"]')!.dispatchEvent(new Event('change'));
    navegador.detectChanges();
  }

  function marcarSoNovos(): void {
    tela().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    navegador.detectChanges();
  }

  function escolherImovel(id: string): void {
    campoImovel().value = id;
    campoImovel().dispatchEvent(new Event('change'));
  }

  /** Responde à marcação em aberto e devolve os ids enviados. */
  async function responderMarcacao(sobram: number): Promise<string[]> {
    let ids: string[] = [];
    await ate(() => {
      const pedido = api.expectOne(MARCAR_COMO_LIDAS);
      ids = pedido.operation.variables['ids'] as string[];
      pedido.flushData({ marcarNotificacoesComoLidas: sobram });
    });
    return ids;
  }

  it('CA02: mostra os de todos os imóveis, na ordem da API, com os dados de cada um', async () => {
    await navegador.navigateByUrl('/candidatos', Candidatos);
    expect(texto()).toContain('Carregando candidatos');
    expect(await responder(TODOS)).toEqual({ filtros: {}, pagina: 1, visita: undefined });

    await ate(() => expect(nomes()).toEqual(['Rita Lima', 'José Reis', 'Rita Lima']));
    expect(quantidade()).toBe('3 candidatos');
    const [rita, jose, ritaNoApartamento] = cartoes();
    expect(rita.querySelector('time')!.textContent).toBe(formatarDataHora(RITA.criadoEm));
    expect(rita.textContent).toContain('(31) 99999-0000');
    expect(rita.textContent).toContain('rita@example.com');
    expect(rita.querySelector('.recado')).toBeNull();
    expect(jose.querySelector('.recado')!.textContent).toBe('Aceita gato?');

    const daCasa = rita.querySelector('app-resumo-imovel')!;
    expect(daCasa.querySelector('img')!.getAttribute('src')).toBe('/fotos/f1');
    expect(link(daCasa, '/imoveis/casa')!.textContent).toBe('Casa em Campeche');
    expect(daCasa.querySelector('strong')!.textContent).toMatch(/^R\$\s3\.200,00$/);
    expect(daCasa.textContent).not.toContain('Inativo');
    expect(daCasa.textContent).not.toContain('Gaivotas');

    const doApartamento = ritaNoApartamento.querySelector('app-resumo-imovel')!;
    expect(doApartamento.querySelector('img')!.getAttribute('src')).toBe('/sem-foto.svg');
    expect(doApartamento.textContent).toContain('Apartamento em Bela Vista');
    expect(doApartamento.querySelector('.etiqueta')!.textContent).toBe('Inativo');
    expect(doApartamento.querySelector('a')).toBeNull();
  });

  it('CA03: mantém os parágrafos e mostra o código como texto', async () => {
    const mensagem = 'Bom dia!\n\nPosso visitar? <b>oi</b>';
    await abrirComLista([{ ...RITA, mensagem }]);

    const recado = tela().querySelector('.recado')!;
    expect(recado.textContent).toBe(mensagem);
    expect(recado.children).toHaveLength(0);
  });

  describe('filtros', () => {
    it('CA04: o filtro só oferece imóveis com candidato, e a escolha vai para o endereço', async () => {
      await abrirComLista(TODOS);
      await ate(() =>
        expect([...campoImovel().options].map(({ value }) => value)).toEqual([
          '',
          'apartamento',
          'casa',
        ]),
      );

      escolherImovel('casa');
      const { filtros } = await responder([RITA, JOSE]);
      await responderImovel(CASA);
      expect(filtros).toEqual({ imovelId: 'casa' });
      await ate(() => expect(nomes()).toEqual(['Rita Lima', 'José Reis']));
      expect(url()).toBe('/candidatos?imovel=casa');
      expect(quantidade()).toBe('2 candidatos');
    });

    it('CA04: aberta pelo endereço, mantém a escolha e mostra o imóvel uma vez só', async () => {
      await abrirComLista([RITA, JOSE], '/candidatos?imovel=casa');

      expect(nomes()).toEqual(['Rita Lima', 'José Reis']);
      expect(campoImovel().value).toBe('casa');
      expect(tela().querySelectorAll('app-resumo-imovel')).toHaveLength(1);
      expect(tela().querySelector('app-resumo-imovel .endereco')!.textContent).toBe(
        'Rua das Gaivotas, 10, Campeche, Florianópolis/SC, CEP 88063-000',
      );
    });

    it('ao trocar de imóvel, os pedidos do anterior não ficam com o nome do novo', async () => {
      await abrirComLista([RITA, JOSE], '/candidatos?imovel=casa');
      escolherImovel('apartamento');
      await ate(() => expect(texto()).toContain('Carregando candidatos'));
      expect(cartoes()).toHaveLength(0);
    });

    it('CA05: a busca vai para a API com o imóvel, e nunca para o endereço', async () => {
      await abrirComLista(TODOS);

      buscar(' jose ');
      expect((await responder([JOSE])).filtros).toEqual({ busca: 'jose' });
      await ate(() => expect(quantidade()).toBe('1 candidato'));
      expect(url()).toBe('/candidatos');

      escolherImovel('casa');
      expect((await responder([JOSE])).filtros).toEqual({ busca: 'jose', imovelId: 'casa' });
      await responderImovel(CASA);
      await ate(() => expect(nomes()).toEqual(['José Reis']));
      expect(url()).toBe('/candidatos?imovel=casa');
    });

    it('CA08 da 008: a busca espera meio segundo depois da última tecla', async () => {
      await abrirComLista(TODOS);
      vi.useFakeTimers();
      for (const parcial of ['r', 'ri', 'rit', 'rita']) {
        digitar(parcial);
        await vi.advanceTimersByTimeAsync(400);
      }
      api.expectNone(CANDIDATOS);
      await vi.advanceTimersByTimeAsync(150);
      vi.useRealTimers();

      expect((await responder([RITA])).filtros).toEqual({ busca: 'rita' });
    });

    it('CA13: a busca sem resultado oferece limpar, que volta a mostrar todos', async () => {
      await abrirComLista([RITA, JOSE], '/candidatos?imovel=casa');
      marcarSoNovos();
      await responder([]);
      buscar('xyz');
      expect((await responder([])).filtros).toEqual({
        imovelId: 'casa',
        soNovos: true,
        busca: 'xyz',
      });
      await ate(() => expect(texto()).toContain('Nenhum candidato atende aos filtros'));
      expect(quantidade()).toBe('Nenhum candidato encontrado');

      clicar('Limpar filtros');
      await ate(() => expect(url()).toBe('/candidatos'));
      expect(api.match(CANDIDATOS).at(-1)!.operation.variables['filtros']).toEqual({});
      expect(texto()).not.toContain('Limpar filtros');
      expect(document.activeElement).toBe(tela().querySelector('[role="status"]'));
    });

    it('sem as opções, avisa no campo e deixa tentar de novo, e a lista continua', async () => {
      await navegador.navigateByUrl('/candidatos', Candidatos);
      await responder(TODOS);
      await ate(() => api.expectOne(IMOVEIS_COM_CANDIDATOS).networkError(new Error('sem conexão')));

      await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));
      expect(cartoes()).toHaveLength(3);

      clicar('Tentar de novo carregar os imóveis');
      await responderOpcoes([CASA, APARTAMENTO]);
      await ate(() => expect(campoImovel().options).toHaveLength(3));
      expect(texto()).not.toContain('Não foi possível carregar os imóveis.');
      expect(cartoes()).toHaveLength(3);
      // O botão some, e o foco fica no campo que ele consertou.
      expect(document.activeElement).toBe(campoImovel());
    });
  });

  describe('páginas (spec 008)', () => {
    const TRES = { total: 25, paginas: 3 };
    // O jsdom não tem rolagem.
    beforeEach(() => (Element.prototype.scrollIntoView = vi.fn<() => void>()));
    afterEach(() => vi.useRealTimers());

    it('CA08: mostra o total de todas, e a página muda sem sair do endereço', async () => {
      await abrirComLista([RITA], undefined, TRES);
      expect(quantidade()).toBe('25 candidatos · página 1 de 3');

      clicar('Próxima');
      expect(document.activeElement).toBe(tela().querySelector('[role="status"]'));
      // Os pedidos de antes ficam na tela até a resposta.
      expect(nomes()).toEqual(['Rita Lima']);
      expect(await responder([JOSE], { ...TRES, pagina: 2 })).toEqual({
        filtros: {},
        pagina: 2,
        visita: VISITA,
      });
      await ate(() => expect(nomes()).toEqual(['José Reis']));
      expect(quantidade()).toBe('25 candidatos · página 2 de 3');
      expect(url()).toBe('/candidatos');

      buscar('rita');
      expect(await responder([RITA])).toEqual({
        filtros: { busca: 'rita' },
        pagina: 1,
        visita: VISITA,
      });
      await ate(() => expect(quantidade()).toBe('1 candidato'));
    });

    it('CA10: cada página marca só os pedidos dela, uma vez cada', async () => {
      const rita = { ...RITA, novo: true };
      const jose = { ...JOSE, novo: true };
      const DUAS = { total: 12, paginas: 2 };
      await abrirComLista([rita], undefined, DUAS);
      expect(await responderMarcacao(2)).toEqual(['rita-casa']);
      await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(2));

      clicar('Próxima');
      await responder([jose], { ...DUAS, pagina: 2 });
      expect(await responderMarcacao(0)).toEqual(['jose-casa']);

      clicar('Anterior');
      await responder([rita], DUAS);
      await ate(() => expect(novos()).toEqual(['Rita Lima']));
      await navegador.fixture.whenStable();
      api.expectNone(MARCAR_COMO_LIDAS);
    });

    it('CA14: recarregar mantém o imóvel e volta à página 1, em outra visita', async () => {
      await abrirComLista([RITA], '/candidatos?imovel=casa', TRES);
      clicar('Página 2');
      await responder([JOSE], { ...TRES, pagina: 2 });
      await ate(() => expect(nomes()).toEqual(['José Reis']));

      const endereco = url();
      expect(endereco).toBe('/candidatos?imovel=casa');
      await navegador.navigateByUrl('/outra');
      // `abrir` confere que é a página 1, sem a visita de antes.
      await abrirComLista([RITA], endereco, TRES);
      expect(campoImovel().value).toBe('casa');
    });

    it('CA15: falha ao mudar de página avisa, e tentar de novo mantém a página e os filtros', async () => {
      await abrirComLista([RITA], undefined, TRES);
      marcarSoNovos();
      await responder([RITA], TRES);
      clicar('Próxima');
      await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));

      clicar('Tentar de novo');
      expect(await responder([JOSE], { ...TRES, pagina: 2 })).toEqual({
        filtros: { soNovos: true },
        pagina: 2,
        visita: VISITA,
      });
      await ate(() => expect(quantidade()).toBe('25 candidatos · página 2 de 3'));
    });
  });

  describe('novos', () => {
    it('CA06: marca como lido, mas mantém "Novo" e "Só novos" durante a visita', async () => {
      const rita = { ...RITA, novo: true };
      await abrirComLista([rita, JOSE, RITA_NO_APARTAMENTO]);
      expect(await responderMarcacao(0)).toEqual(['rita-casa']);
      await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(0));
      expect(novos()).toEqual(['Rita Lima']);

      marcarSoNovos();
      expect(await responder([rita])).toEqual({
        filtros: { soNovos: true },
        pagina: 1,
        visita: VISITA,
      });
      await ate(() => expect(quantidade()).toBe('1 candidato'));
      expect(novos()).toEqual(['Rita Lima']);
    });

    it('CA06: na visita seguinte, não há mais nenhum novo nem nada para marcar', async () => {
      await abrirComLista(TODOS);
      await navegador.fixture.whenStable();

      expect(novos()).toEqual([]);
      api.expectNone(MARCAR_COMO_LIDAS);
      marcarSoNovos();
      await responder([]);
      await ate(() => expect(texto()).toContain('Nenhum candidato atende aos filtros'));
    });

    it('CA07: marca só os do imóvel escolhido, e os outros quando aparecem, uma vez cada', async () => {
      const daCasa = { ...RITA, novo: true };
      const doApartamento = { ...RITA_NO_APARTAMENTO, novo: true };
      await abrirComLista([daCasa], '/candidatos?imovel=casa');
      expect(await responderMarcacao(1)).toEqual(['rita-casa']);
      await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(1));

      escolherImovel('');
      await responder([daCasa, doApartamento]);
      expect(await responderMarcacao(0)).toEqual(['rita-apartamento']);

      escolherImovel('casa');
      await responder([daCasa]);
      await responderImovel(CASA);
      await ate(() => expect(cartoes()).toHaveLength(1));
      await navegador.fixture.whenStable();
      api.expectNone(MARCAR_COMO_LIDAS);
    });

    it('não marca o que a tela não chegou a mostrar', async () => {
      await abrir([{ ...RITA, novo: true }], '/candidatos?imovel=casa');
      await ate(() => api.expectOne(MEU_IMOVEL).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));
      api.expectNone(MARCAR_COMO_LIDAS);

      clicar('Tentar de novo');
      await responderImovel(CASA);
      expect(await responderMarcacao(0)).toEqual(['rita-casa']);
    });

    it('a falha ao marcar não atrapalha a lista', async () => {
      await abrirComLista([{ ...RITA, novo: true }]);
      await ate(() => api.expectOne(MARCAR_COMO_LIDAS).networkError(new Error('sem conexão')));
      await navegador.fixture.whenStable();
      navegador.detectChanges();

      expect(nomes()).toEqual(['Rita Lima']);
      expect(tela().querySelector('[role="alert"]')).toBeNull();
    });
  });

  describe('vindo do sino (spec 008)', () => {
    const DO_JOSE = '/candidatos?imovel=casa&pedido=jose-casa';
    const DUAS = { total: 15, pagina: 2, paginas: 2 };
    beforeEach(() => (Element.prototype.scrollIntoView = vi.fn<() => void>()));

    it('CA13: abre na página do pedido, e o endereço fica só com o imóvel', async () => {
      await navegador.navigateByUrl(DO_JOSE, Candidatos);
      expect(await responder([JOSE], DUAS)).toEqual({
        filtros: { imovelId: 'casa' },
        pagina: 1,
        pedido: 'jose-casa',
        visita: undefined,
      });
      await responderOpcoes([CASA]);
      await responderImovel(CASA);

      await ate(() => expect(quantidade()).toBe('15 candidatos · página 2 de 2'));
      expect(nomes()).toEqual(['José Reis']);
      await ate(() => expect(url()).toBe('/candidatos?imovel=casa'));
      // Tirar o pedido do endereço não busca a lista outra vez.
      await navegador.fixture.whenStable();
      api.expectNone(CANDIDATOS);

      clicar('Anterior');
      expect(await responder([RITA], { ...DUAS, pagina: 1 })).toEqual({
        filtros: { imovelId: 'casa' },
        pagina: 1,
        visita: VISITA,
      });
      await ate(() => expect(nomes()).toEqual(['Rita Lima']));
    });

    it('id maior que o de um pedido, editado à mão, vai cortado: a API não o recusa', async () => {
      await navegador.navigateByUrl(`/candidatos?pedido=${'a'.repeat(50)}`, Candidatos);
      expect(await responder([JOSE])).toMatchObject({ pedido: 'a'.repeat(36) });
      await responderOpcoes([CASA]);
    });

    it('CA10 da 007: com a tela aberta, traz a lista atual, sem os filtros de antes', async () => {
      await abrirComLista([JOSE], '/candidatos?imovel=casa');
      marcarSoNovos();
      await responder([]);
      buscar('jose');
      await responder([]);

      await navegador.navigateByUrl('/candidatos?imovel=casa&pedido=rita-casa');
      expect(await responder([{ ...RITA, novo: true }, JOSE])).toEqual({
        filtros: { imovelId: 'casa' },
        pagina: 1,
        pedido: 'rita-casa',
        visita: undefined,
      });
      await responderOpcoes([CASA]);
      await ate(() => expect(nomes()).toEqual(['Rita Lima', 'José Reis']));
      expect(novos()).toEqual(['Rita Lima']);
      expect(await responderMarcacao(0)).toEqual(['rita-casa']);
      expect(tela().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
      expect(tela().querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false);
      await ate(() => expect(url()).toBe('/candidatos?imovel=casa'));
      api.expectNone(CANDIDATOS);
    });

    it('a mesma notificação, clicada de novo, busca de novo', async () => {
      for (const visitas of [1, 2]) {
        await navegador.navigateByUrl(DO_JOSE);
        const { pedido, visita } = await responder([JOSE], DUAS);
        expect([visitas, pedido, visita]).toEqual([visitas, 'jose-casa', undefined]);
        if (visitas === 1) await responderImovel(CASA);
        await ate(() => expect(url()).toBe('/candidatos?imovel=casa'));
      }
    });

    it('se a lista falhar, tentar de novo ainda leva ao pedido', async () => {
      await navegador.navigateByUrl(DO_JOSE, Candidatos);
      await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('sem conexão')));
      await responderImovel(CASA);
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));

      clicar('Tentar de novo');
      expect((await responder([JOSE], DUAS)).pedido).toBe('jose-casa');
      await ate(() => expect(nomes()).toEqual(['José Reis']));
    });
  });

  it('CA08: celular e fixo têm telefone e e-mail, e só o celular tem WhatsApp', async () => {
    await abrirComLista(TODOS);
    const [rita, jose] = cartoes();

    expect(link(rita, 'tel:')!.getAttribute('href')).toBe('tel:+5531999990000');
    expect(link(rita, 'mailto:')!.getAttribute('href')).toBe('mailto:rita@example.com');
    expect(link(jose, 'tel:')!.getAttribute('href')).toBe('tel:+554833330000');
    expect(link(jose, 'mailto:')!.getAttribute('href')).toBe('mailto:jose@example.com');

    expect(jose.textContent).not.toContain('WhatsApp');
    const whatsapp = link(rita, 'https://wa.me/')!;
    expect(whatsapp.textContent!.trim()).toBe('WhatsApp');
    expect(whatsapp.target).toBe('_blank');
    expect(whatsapp.rel).toBe('noopener noreferrer');
    const conversa = new URL(whatsapp.href);
    expect(conversa.pathname).toBe('/5531999990000');
    expect(conversa.searchParams.get('text')).toBe(
      'Olá, Rita Lima! Recebi seu interesse em alugar o imóvel Casa em Campeche. Podemos conversar?',
    );
  });

  it('todo candidato tem o ícone de conversa antes do WhatsApp, e só o com conta leva a ela', async () => {
    await abrirComLista([{ ...RITA, temConta: true }, RITA_NO_APARTAMENTO]);
    const [comConta, semConta] = cartoes();

    const [conversa, whatsapp] = comConta.querySelectorAll('.contatos a');
    expect(conversa.getAttribute('href')).toBe('/candidatos/rita-casa/conversa');
    expect(conversa.getAttribute('aria-label')).toBe('Conversar com Rita Lima');
    expect(whatsapp.textContent).toContain('WhatsApp');

    const [bloqueado, whatsappSemConta] = semConta.querySelectorAll('.contatos :is(a, button)');
    expect(bloqueado.tagName).toBe('BUTTON');
    expect(bloqueado.getAttribute('aria-disabled')).toBe('true');
    const motivo = semConta.querySelector(`#${bloqueado.getAttribute('aria-describedby')}`)!;
    expect(motivo.textContent).toBe('Este candidato não tem conta');
    expect(whatsappSemConta.textContent).toContain('WhatsApp');
  });

  describe('sem resultado', () => {
    it('CA13: quem não tem nenhum candidato vê isso, mesmo com a busca preenchida', async () => {
      await abrir([], '/candidatos', {}, []);
      await ate(() => expect(texto()).toContain('Nenhum candidato ainda.'));
      expect(quantidade()).toBe('');

      buscar('xyz');
      await responder([]);
      await ate(() => expect(texto()).toContain('Nenhum candidato ainda.'));
    });

    it('CA13: o imóvel sem candidato aparece com os dados dele e o próprio aviso', async () => {
      await abrir([], '/candidatos?imovel=a1');
      await responderImovel(IMOVEL);

      await ate(() => expect(texto()).toContain('Ninguém pediu para alugar este imóvel ainda.'));
      expect(tela().querySelector('app-resumo-imovel')!.textContent).toContain(
        'Rua São João, 10, Apto 2, Centro',
      );
      expect(campoImovel().selectedOptions[0].textContent).toContain('Apartamento em Centro');
    });

    it('CA14: imóvel que não é dele, ou não existe, leva de volta a todos', async () => {
      await navegador.navigateByUrl('/candidatos?imovel=de-outro', Candidatos);
      // Um id que nem parece um id: a API recusa as duas consultas, e a do imóvel é a que explica.
      await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('recusada')));
      await responderOpcoes([CASA]);
      navegador.detectChanges();
      expect(texto()).toContain('Carregando candidatos');
      await ate(() =>
        api.expectOne(MEU_IMOVEL).flush({
          errors: [
            {
              message: 'Imóvel não encontrado',
              extensions: { originalError: { codigo: 'IMOVEL_NAO_ENCONTRADO' } },
            },
          ],
        }),
      );

      await ate(() => expect(texto()).toContain('Imóvel não encontrado.'));
      expect(texto()).not.toContain('Não foi possível');
      expect(tela().querySelector('app-resumo-imovel')).toBeNull();
      expect(cartoes()).toHaveLength(0);

      tela().querySelector<HTMLAnchorElement>('[role="alert"] a')!.click();
      expect((await responder(TODOS)).filtros).toEqual({});
      await ate(() => expect(quantidade()).toBe('3 candidatos'));
      expect(url()).toBe('/candidatos');
      expect(campoImovel().value).toBe('');
      expect(document.activeElement).toBe(tela().querySelector('[role="status"]'));
    });
  });

  describe('falha', () => {
    it('CA15: avisa e, com "Tentar de novo", mostra a lista', async () => {
      await navegador.navigateByUrl('/candidatos', Candidatos);
      await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));
      expect(quantidade()).toBe('');

      clicar('Tentar de novo');
      await responder(TODOS);
      await ate(() => expect(cartoes()).toHaveLength(3));
      expect(tela().querySelector('[role="alert"]')).toBeNull();
      expect(document.activeElement).toBe(tela().querySelector('[role="status"]'));
    });

    it('CA15: vale também para a consulta do imóvel escolhido', async () => {
      await abrir([], '/candidatos?imovel=a1');
      await ate(() => api.expectOne(MEU_IMOVEL).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));

      clicar('Tentar de novo');
      await responderImovel(IMOVEL);
      await ate(() => expect(texto()).toContain('Ninguém pediu para alugar este imóvel ainda.'));
    });
  });
});
