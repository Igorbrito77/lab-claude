import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { formatarDataHora } from '../comum/formato';
import { IMOVEL } from '../imoveis/imovel.exemplo';
import { MEU_IMOVEL } from '../imoveis/imoveis.query';
import { MARCAR_COMO_LIDAS } from '../notificacoes/notificacoes.mutation';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { JOSE, RITA, RITA_NO_APARTAMENTO } from './candidato.exemplo';
import { Candidatos } from './candidatos';
import { Candidato, CANDIDATOS } from './candidatos.query';

const TODOS = [RITA, JOSE, RITA_NO_APARTAMENTO];

describe('Candidatos', () => {
  let api: ApolloTestingController;
  let navegador: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ApolloTestingModule],
      providers: [
        provideRouter([{ path: 'candidatos', component: Candidatos }], withComponentInputBinding()),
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

  const responder = (candidatos: Candidato[]) =>
    ate(() => api.expectOne(CANDIDATOS).flushData({ candidatos }));

  async function abrir(candidatos: Candidato[], endereco = '/candidatos'): Promise<void> {
    await navegador.navigateByUrl(endereco, Candidatos);
    await responder(candidatos);
  }

  const abrirComLista = async (candidatos: Candidato[], endereco?: string) => {
    await abrir(candidatos, endereco);
    await ate(() => expect(cartoes().length).toBeGreaterThan(0));
  };

  function clicar(rotulo: string): void {
    [...tela().querySelectorAll('button')]
      .find((botao) => botao.textContent!.trim() === rotulo)!
      .click();
    navegador.detectChanges();
  }

  function buscar(digitado: string): void {
    const campo = tela().querySelector<HTMLInputElement>('input[type="search"]')!;
    campo.value = digitado;
    campo.dispatchEvent(new Event('input'));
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
    await responder(TODOS);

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
      expect([...campoImovel().options].map(({ value }) => value)).toEqual([
        '',
        'apartamento',
        'casa',
      ]);

      escolherImovel('casa');
      await ate(() => expect(nomes()).toEqual(['Rita Lima', 'José Reis']));
      expect(url()).toBe('/candidatos?imovel=casa');
      expect(quantidade()).toBe('2 candidatos');
    });

    it('CA04: aberta pelo endereço, mantém a escolha e mostra o imóvel uma vez só', async () => {
      await abrirComLista(TODOS, '/candidatos?imovel=casa');

      expect(nomes()).toEqual(['Rita Lima', 'José Reis']);
      expect(campoImovel().value).toBe('casa');
      expect(tela().querySelectorAll('app-resumo-imovel')).toHaveLength(1);
      expect(tela().querySelector('app-resumo-imovel .endereco')!.textContent).toBe(
        'Rua das Gaivotas, 10, Campeche, Florianópolis/SC, CEP 88063-000',
      );
      api.expectNone(MEU_IMOVEL);
    });

    it('CA05: a busca responde na hora, combina com o imóvel e não vai para o endereço', async () => {
      await abrirComLista(TODOS);

      buscar('jose');
      expect(nomes()).toEqual(['José Reis']);
      expect(quantidade()).toBe('1 candidato');

      buscar('RITA@');
      expect(nomes()).toEqual(['Rita Lima', 'Rita Lima']);
      expect(quantidade()).toBe('2 candidatos');
      expect(url()).toBe('/candidatos');

      escolherImovel('casa');
      await ate(() => expect(nomes()).toEqual(['Rita Lima']));
      expect(quantidade()).toBe('1 candidato');
      expect(url()).toBe('/candidatos?imovel=casa');
    });

    it('CA13: a busca sem resultado oferece limpar, que volta a mostrar todos', async () => {
      await abrirComLista(TODOS, '/candidatos?imovel=casa');
      marcarSoNovos();
      buscar('xyz');
      expect(texto()).toContain('Nenhum candidato atende aos filtros');
      expect(quantidade()).toBe('Nenhum candidato encontrado');

      clicar('Limpar filtros');
      await ate(() => expect(quantidade()).toBe('3 candidatos'));
      expect(url()).toBe('/candidatos');
      expect(texto()).not.toContain('Limpar filtros');
      expect(document.activeElement).toBe(tela().querySelector('[role="status"]'));
    });
  });

  describe('novos', () => {
    it('CA06: marca como lido, mas mantém "Novo" e "Só novos" durante a visita', async () => {
      await abrirComLista([{ ...RITA, lido: false }, JOSE, RITA_NO_APARTAMENTO]);
      expect(await responderMarcacao(0)).toEqual(['rita-casa']);
      await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(0));
      expect(novos()).toEqual(['Rita Lima']);

      marcarSoNovos();
      expect(nomes()).toEqual(['Rita Lima']);
      expect(quantidade()).toBe('1 candidato');
    });

    it('CA06: na visita seguinte, não há mais nenhum novo nem nada para marcar', async () => {
      await abrirComLista(TODOS);
      await navegador.fixture.whenStable();

      expect(novos()).toEqual([]);
      api.expectNone(MARCAR_COMO_LIDAS);
      marcarSoNovos();
      expect(texto()).toContain('Nenhum candidato atende aos filtros');
    });

    it('CA07: marca só os do imóvel escolhido, e os outros quando aparecem, uma vez cada', async () => {
      const lista = [
        { ...RITA, lido: false },
        { ...RITA_NO_APARTAMENTO, lido: false },
      ];
      await abrirComLista(lista, '/candidatos?imovel=casa');
      expect(await responderMarcacao(1)).toEqual(['rita-casa']);
      await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(1));

      escolherImovel('');
      expect(await responderMarcacao(0)).toEqual(['rita-apartamento']);

      escolherImovel('casa');
      await ate(() => expect(cartoes()).toHaveLength(1));
      await navegador.fixture.whenStable();
      api.expectNone(MARCAR_COMO_LIDAS);
    });

    it('a falha ao marcar não atrapalha a lista', async () => {
      await abrirComLista([{ ...RITA, lido: false }]);
      await ate(() => api.expectOne(MARCAR_COMO_LIDAS).networkError(new Error('sem conexão')));
      await navegador.fixture.whenStable();
      navegador.detectChanges();

      expect(nomes()).toEqual(['Rita Lima']);
      expect(tela().querySelector('[role="alert"]')).toBeNull();
    });

    it('o pedido do sino traz a lista atual, sem o filtro de antes escondendo quem chegou', async () => {
      await abrirComLista([JOSE], '/candidatos?imovel=casa');
      marcarSoNovos();
      buscar('jose');

      TestBed.inject(NotificacoesService).pedirCandidatosDeNovo();
      await responder([{ ...RITA, lido: false }, JOSE]);
      await ate(() => expect(nomes()).toEqual(['Rita Lima', 'José Reis']));
      expect(novos()).toEqual(['Rita Lima']);
      expect(await responderMarcacao(0)).toEqual(['rita-casa']);
      expect(tela().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
      expect(tela().querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false);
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

  describe('sem resultado', () => {
    it('CA13: quem não tem nenhum candidato vê isso, mesmo com a busca preenchida', async () => {
      await abrir([]);
      await ate(() => expect(texto()).toContain('Nenhum candidato ainda.'));
      expect(quantidade()).toBe('');

      buscar('xyz');
      expect(texto()).toContain('Nenhum candidato ainda.');
    });

    it('CA13: o imóvel sem candidato aparece com os dados dele e o próprio aviso', async () => {
      await abrir(TODOS, '/candidatos?imovel=a1');
      await ate(() => {
        const pedido = api.expectOne(MEU_IMOVEL);
        expect(pedido.operation.variables).toEqual({ id: 'a1' });
        pedido.flushData({ meuImovel: IMOVEL });
      });

      await ate(() => expect(texto()).toContain('Ninguém pediu para alugar este imóvel ainda.'));
      expect(tela().querySelector('app-resumo-imovel')!.textContent).toContain(
        'Rua São João, 10, Apto 2, Centro',
      );
      expect(campoImovel().selectedOptions[0].textContent).toContain('Apartamento em Centro');
    });

    it('CA14: imóvel que não é dele, ou não existe, leva de volta a todos', async () => {
      await abrir(TODOS, '/candidatos?imovel=de-outro');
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
      expect(tela().querySelector('app-resumo-imovel')).toBeNull();
      expect(cartoes()).toHaveLength(0);

      tela().querySelector<HTMLAnchorElement>('[role="alert"] a')!.click();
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

    it('CA15: vale também para a consulta do imóvel sem candidato', async () => {
      await abrir(TODOS, '/candidatos?imovel=a1');
      await ate(() => api.expectOne(MEU_IMOVEL).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os candidatos.'));

      clicar('Tentar de novo');
      await ate(() => api.expectOne(MEU_IMOVEL).flushData({ meuImovel: IMOVEL }));
      await ate(() => expect(texto()).toContain('Ninguém pediu para alugar este imóvel ainda.'));
    });
  });
});
