import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { Filtros } from '../../comum/filtros/filtros-da-url';
import { ANUNCIO_ABERTO as EXEMPLO } from '../../imoveis/imovel.exemplo';
import { Municipio } from '../../imoveis/imovel.model';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { ANUNCIOS, MUNICIPIOS_ANUNCIADOS } from '../anuncios.query';
import { ListaAnuncios } from './lista-anuncios';

@Component({ template: 'outra tela' })
class OutraTela {}

const MUNICIPIOS: Municipio[] = [
  { cidade: 'Rio de Janeiro', uf: 'RJ', bairros: ['Copacabana'] },
  { cidade: 'São Paulo', uf: 'SP', bairros: ['Bela Vista', 'Lapa'] },
];
const RIO = { ...EXEMPLO, id: 'rio', cidade: 'Rio de Janeiro', uf: 'RJ', bairro: 'Copacabana' };
const SAO_PAULO = { ...EXEMPLO, id: 'sp', bairro: 'Bela Vista' };

describe('ListaAnuncios', () => {
  let api: ApolloTestingController;
  let navegador: RouterTestingHarness;
  const proprietario = signal<Proprietario | null>(null);

  beforeEach(async () => {
    proprietario.set(null);
    await TestBed.configureTestingModule({
      imports: [ListaAnuncios, ApolloTestingModule],
      providers: [
        provideRouter([
          { path: 'imoveis', component: ListaAnuncios },
          { path: 'imoveis/:id', component: OutraTela },
        ]),
        { provide: SessaoService, useValue: { proprietario } },
      ],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    navegador = await RouterTestingHarness.create();
  });

  afterEach(() => vi.useRealTimers());

  const endereco = () => decodeURIComponent(TestBed.inject(Router).url);
  const tela = () => navegador.fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const cartoes = () => tela().querySelectorAll('app-cartao-imovel').length;
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      navegador.detectChanges();
      conferir();
    });

  /** O campo pelo rótulo que a pessoa lê. */
  function campo<T extends HTMLInputElement | HTMLSelectElement>(rotulo: string): T {
    const label = [...tela().querySelectorAll('label')].find(
      (elemento) => elemento.querySelector('.rotulo')!.textContent === rotulo,
    )!;
    return label.querySelector<T>('input, select')!;
  }
  const opcoes = (rotulo: string) =>
    [...campo<HTMLSelectElement>(rotulo).options].map((opcao) => opcao.text.trim());
  const botao = (rotulo: string) =>
    [...tela().querySelectorAll('button')].find((b) => b.textContent!.trim() === rotulo);

  function escolher(rotulo: string, opcao: string): void {
    const select = campo<HTMLSelectElement>(rotulo);
    const escolhida = [...select.options].find((o) => o.text.trim() === opcao);
    expect(escolhida, `opção ${opcao} em ${rotulo}`).toBeDefined();
    select.value = escolhida!.value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    navegador.detectChanges();
  }

  function digitar(rotulo: string, valor: string): void {
    const input = campo<HTMLInputElement>(rotulo);
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    navegador.detectChanges();
  }

  /** Responde ao pedido em aberto, conferindo com quais filtros ele foi feito. */
  const responder = (filtros: Filtros, anuncios: object[]) =>
    ate(() => {
      const pedido = api.expectOne(ANUNCIOS);
      expect(pedido.operation.variables).toEqual({ filtros });
      pedido.flushData({ anuncios });
    });
  const responderMunicipios = () =>
    ate(() => api.expectOne(MUNICIPIOS_ANUNCIADOS).flushData({ municipiosAnunciados: MUNICIPIOS }));

  /** Abre a lista já respondida. */
  async function abrir(
    consulta = '',
    filtros: Filtros = {},
    anuncios: object[] = [SAO_PAULO, RIO],
  ): Promise<void> {
    await navegador.navigateByUrl(`/imoveis${consulta}`);
    await responder(filtros, anuncios);
    await responderMunicipios();
    await ate(() => expect(texto()).not.toContain('Carregando'));
    expect(cartoes()).toBe(anuncios.length);
  }

  it('CA17: mostra os anúncios na ordem da API, com os dados do cartão', async () => {
    await navegador.navigateByUrl('/imoveis');
    expect(texto()).toContain('Carregando imóveis');
    await responder({}, [
      { ...EXEMPLO, id: 'b', bairro: 'Lapa' },
      { ...EXEMPLO, id: 'a', bairro: 'Centro' },
    ]);

    await ate(() => expect(cartoes()).toBe(2));
    expect(texto()).toMatch(/Lapa.*Centro/);
    expect(texto()).toContain('Apartamento · São Paulo/SP');
    expect(texto()).toContain('2 quartos · 72,5 m²');
    expect(texto()).toContain('R$ 1.234,10 por mês');
    // A API manda a rua, mas o cartão não a mostra.
    expect(texto()).not.toContain(EXEMPLO.logradouro);
  });

  it('CA03: só o proprietário logado vê "Cadastrar imóvel"', async () => {
    await abrir('', {}, []);
    expect(texto()).toContain('Nenhum imóvel disponível');
    expect(texto()).not.toContain('Cadastrar imóvel');

    proprietario.set({ id: 'p1', nome: 'Pancho' });
    navegador.detectChanges();
    expect(tela().querySelector('.topo a')!.getAttribute('href')).toBe('/meus-imoveis/novo');
  });

  it('permite tentar de novo quando a lista não carrega', async () => {
    await navegador.navigateByUrl('/imoveis');
    await ate(() => api.expectOne(ANUNCIOS).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));

    botao('Tentar de novo')!.click();
    navegador.detectChanges();
    expect(texto()).toContain('Carregando imóveis');
    expect(texto()).not.toContain('Não foi possível');
    await responder({}, [EXEMPLO]);
    await ate(() => expect(texto()).toContain('Centro'));
  });

  describe('filtros (spec 005)', () => {
    it('CA01: começa sem filtro, com a quantidade encontrada', async () => {
      await abrir();

      for (const rotulo of ['Município', 'Bairro', 'Tipo', 'Quartos']) {
        expect(campo(rotulo).value, rotulo).toBe('');
      }
      expect(campo('Preço mínimo').value + campo('Preço máximo').value).toBe('');
      expect(tela().querySelector('[role=status]')!.textContent).toBe('2 imóveis encontrados');
      expect(botao('Limpar filtros')).toBeUndefined();
    });

    it('CA02: cada escolha atualiza a lista, somando os filtros', async () => {
      await abrir();
      escolher('Tipo', 'Apartamento');
      await responder({ tipo: 'APARTAMENTO' }, [SAO_PAULO, RIO]);
      escolher('Quartos', '2+');
      // Os cartões de antes ficam na tela até a resposta (RN16).
      expect(cartoes()).toBe(2);
      expect(texto()).not.toContain('Carregando');
      await responder({ tipo: 'APARTAMENTO', quartosMinimo: 2 }, [RIO]);

      await ate(() => expect(texto()).toContain('1 imóvel encontrado'));
      expect(endereco()).toBe('/imoveis?tipo=APARTAMENTO&quartos=2');
    });

    it('CA03: o bairro depende do município, e sai quando ele muda', async () => {
      await abrir();
      expect(campo('Bairro').disabled).toBe(true);
      expect(opcoes('Município')).toEqual(['Todos', 'Rio de Janeiro/RJ', 'São Paulo/SP']);

      escolher('Município', 'São Paulo/SP');
      await responder({ cidade: 'São Paulo', uf: 'SP' }, [SAO_PAULO]);
      await ate(() => expect(campo('Bairro').disabled).toBe(false));
      expect(opcoes('Bairro')).toEqual(['Todos', 'Bela Vista', 'Lapa']);

      escolher('Bairro', 'Lapa');
      await responder({ cidade: 'São Paulo', uf: 'SP', bairro: 'Lapa' }, []);
      escolher('Município', 'Rio de Janeiro/RJ');
      // Um pedido só: nunca o bairro de São Paulo com o município do Rio.
      await responder({ cidade: 'Rio de Janeiro', uf: 'RJ' }, [RIO]);

      expect(campo('Bairro').value).toBe('');
      expect(endereco()).toBe('/imoveis?cidade=Rio de Janeiro&uf=RJ');
    });

    it('CA07: o preço espera meio segundo depois da última tecla', async () => {
      await abrir();
      vi.useFakeTimers();
      for (const parcial of ['1', '1.9', '1.98', '1.980']) {
        digitar('Preço mínimo', parcial);
        await vi.advanceTimersByTimeAsync(400);
      }
      api.expectNone(ANUNCIOS);
      await vi.advanceTimersByTimeAsync(150);
      vi.useRealTimers();
      await responder({ precoMinimo: '1980' }, [SAO_PAULO]);

      expect(endereco()).toBe('/imoveis?precoMinimo=1980');
      // O campo continua como a pessoa escreveu.
      expect(campo('Preço mínimo').value).toBe('1.980');
    });

    it('CA07: sair do campo aplica o preço sem esperar', async () => {
      await abrir();
      digitar('Preço máximo', '4350,50');
      campo('Preço máximo').dispatchEvent(new Event('blur'));
      await responder({ precoMaximo: '4350.50' }, [RIO]);
    });

    it('não perde o preço que está sendo digitado ao mudar outro filtro', async () => {
      await abrir();
      digitar('Preço mínimo', '1.5');
      escolher('Tipo', 'Apartamento');
      await responder({ tipo: 'APARTAMENTO' }, [SAO_PAULO]);

      expect(campo('Preço mínimo').value).toBe('1.5');
      digitar('Preço mínimo', '1.500');
      await responder({ tipo: 'APARTAMENTO', precoMinimo: '1500' }, [SAO_PAULO]);
    });

    it('CA08: preço inválido mostra o motivo e não muda a lista', async () => {
      await abrir('?precoMinimo=2000', { precoMinimo: '2000' });
      const sair = () => campo('Preço máximo').dispatchEvent(new Event('blur'));

      digitar('Preço máximo', '1.000');
      sair();
      await ate(() => expect(texto()).toContain('O máximo não pode ser menor que o mínimo'));
      digitar('Preço máximo', 'abc');
      sair();
      await ate(() => expect(texto()).toContain('Use vírgula para os centavos'));

      api.expectNone(ANUNCIOS);
      expect(cartoes()).toBe(2);
      expect(endereco()).toBe('/imoveis?precoMinimo=2000');

      // Os outros filtros seguem funcionando, com o último preço válido.
      escolher('Tipo', 'Casa');
      await responder({ tipo: 'CASA', precoMinimo: '2000' }, []);
      expect(campo('Preço máximo').value).toBe('abc');
    });

    it('CA09: sem resultado, diz que são os filtros e deixa limpar todos', async () => {
      document.body.append(tela());
      const consulta = '?cidade=São Paulo&uf=SP&bairro=Lapa&tipo=TERRENO&quartos=1&precoMinimo=10';
      await abrir(
        consulta,
        {
          ...{ cidade: 'São Paulo', uf: 'SP', bairro: 'Lapa' },
          ...{ tipo: 'TERRENO', quartosMinimo: 1, precoMinimo: '10' },
        },
        [],
      );
      expect(texto()).toContain('Nenhum imóvel atende aos filtros');
      expect(texto()).not.toContain('Nenhum imóvel disponível');
      expect(botao('Filtros (5)')).toBeDefined();

      botao('Limpar filtros')!.click();
      await responder({}, [SAO_PAULO, RIO]);
      await ate(() => expect(texto()).toContain('2 imóveis encontrados'));
      expect(endereco()).toBe('/imoveis');
      expect(campo('Município').value + campo('Preço mínimo').value).toBe('');
      expect(botao('Limpar filtros')).toBeUndefined();
      expect(document.activeElement!.getAttribute('role')).toBe('status');
    });

    it('limpar também apaga o preço inválido', async () => {
      await abrir();
      digitar('Preço mínimo', 'abc');
      campo('Preço mínimo').dispatchEvent(new Event('blur'));
      await ate(() => expect(texto()).toContain('Use vírgula'));

      botao('Limpar filtros')!.click();
      await ate(() => expect(campo('Preço mínimo').value).toBe(''));
      expect(texto()).not.toContain('Use vírgula');
    });

    it('CA10: o cartão leva os filtros, para a volta trazê-los de novo', async () => {
      await abrir('?tipo=APARTAMENTO', { tipo: 'APARTAMENTO' });
      expect(tela().querySelector('a.foto')!.getAttribute('href')).toBe(
        '/imoveis/sp?tipo=APARTAMENTO',
      );

      await navegador.navigateByUrl('/imoveis/sp?tipo=APARTAMENTO');
      expect(texto()).toContain('outra tela');
      await abrir('?tipo=APARTAMENTO', { tipo: 'APARTAMENTO' });
      expect(campo('Tipo').value).toBe('APARTAMENTO');
    });

    it('CA11: o link com valor inválido vale só no que está certo', async () => {
      await abrir('?tipo=CASTELO&quartos=2', { quartosMinimo: 2 });
      expect(campo('Tipo').value).toBe('');
      expect(campo('Quartos').value).toBe('2');
    });

    it('CA12: falha avisa, e tentar de novo mantém os filtros', async () => {
      await abrir('?tipo=APARTAMENTO', { tipo: 'APARTAMENTO' });
      escolher('Quartos', '2+');
      await ate(() => api.expectOne(ANUNCIOS).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));
      expect(cartoes()).toBe(0);

      botao('Tentar de novo')!.click();
      await responder({ tipo: 'APARTAMENTO', quartosMinimo: 2 }, [RIO]);
      await ate(() => expect(cartoes()).toBe(1));
    });

    it('CA13: sem a lista de municípios, os outros filtros funcionam', async () => {
      await navegador.navigateByUrl('/imoveis');
      await responder({}, [SAO_PAULO, RIO]);
      await ate(() => api.expectOne(MUNICIPIOS_ANUNCIADOS).networkError(new Error('sem conexão')));
      await ate(() => expect(texto()).toContain('Não foi possível carregar os municípios.'));

      escolher('Tipo', 'Apartamento');
      await responder({ tipo: 'APARTAMENTO' }, [RIO]);
      await ate(() => expect(cartoes()).toBe(1));
    });

    it('mostra o lugar do link mesmo que ele não esteja nas opções', async () => {
      await abrir(
        '?cidade=Natal&uf=RN&bairro=Tirol',
        { cidade: 'Natal', uf: 'RN', bairro: 'Tirol' },
        [],
      );
      await ate(() => expect(campo('Município').value).toBe('Natal/RN'));
      expect(campo('Bairro').value).toBe('Tirol');
    });

    it('RN07: link escrito sem acento marca a opção certa, sem repetir', async () => {
      const filtros = { cidade: 'sao paulo', uf: 'SP', bairro: 'bela vista' };
      await abrir('?cidade=sao paulo&uf=SP&bairro=bela vista', filtros, [SAO_PAULO]);

      await ate(() => {
        expect(opcoes('Município')).toEqual(['Todos', 'Rio de Janeiro/RJ', 'São Paulo/SP']);
        const { options, selectedIndex } = campo<HTMLSelectElement>('Bairro');
        expect(options[selectedIndex].text).toBe('Bela Vista');
      });
    });

    it('RN19: o botão do celular abre e fecha os campos', async () => {
      await abrir('?tipo=CASA', { tipo: 'CASA' });
      const abrirFiltros = botao('Filtros (1)')!;
      expect(abrirFiltros.getAttribute('aria-expanded')).toBe('false');

      abrirFiltros.click();
      navegador.detectChanges();
      expect(abrirFiltros.getAttribute('aria-expanded')).toBe('true');
      expect(tela().querySelector('#campos-dos-filtros')!.classList).toContain('aberto');
    });
  });
});
