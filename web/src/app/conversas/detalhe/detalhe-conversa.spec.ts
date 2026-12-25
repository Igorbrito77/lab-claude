import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { SessaoService } from '../../sessao/sessao.service';
import { CASA, COM_A_RITA, mensagem, mensagens, recusa } from '../conversa.exemplo';
import { ENVIAR_MENSAGEM } from '../conversas.mutation';
import { Assunto, CONVERSA, Mensagem, MENSAGENS } from '../conversas.query';
import { DetalheConversa } from './detalhe-conversa';

/** O que a tela faz sozinha, como buscar novas e marcar como lida, está em `conversa-ao-vivo.spec.ts`. */
describe('DetalheConversa', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<DetalheConversa>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DetalheConversa, ApolloTestingModule],
      providers: [
        provideRouter([]),
        {
          provide: SessaoService,
          useValue: { proprietario: signal({ id: 'p1', nome: 'Pancho' }) },
        },
      ],
    });
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(DetalheConversa);
    fixture.componentRef.setInput('id', 'c1');
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const itens = () => [...tela().querySelectorAll('li')];
  const numeros = () =>
    itens().map((item) => Number(item.querySelector('.texto')!.textContent!.split(' ')[1]));
  const campo = () => tela().querySelector('textarea')!;
  const botao = (rotulo: string) =>
    [...tela().querySelectorAll('button')].find(
      (elemento) => elemento.textContent!.trim() === rotulo,
    )!;
  const falha = () => new Error('sem conexão');

  async function abrir(lista: Mensagem[], assunto: Partial<Assunto> = {}): Promise<void> {
    await ate(() => {
      const pedido = api.expectOne(CONVERSA);
      expect(pedido.operation.variables).toEqual({ id: 'c1' });
      pedido.flushData({ conversa: { ...COM_A_RITA, ...assunto }, mensagens: lista });
    });
    await ate(() => expect(itens()).toHaveLength(lista.length));
  }
  function digitar(valor: string): void {
    campo().value = valor;
    campo().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
  function teclarEnter(opcoes: KeyboardEventInit = {}): KeyboardEvent {
    const tecla = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...opcoes });
    campo().dispatchEvent(tecla);
    fixture.detectChanges();
    return tecla;
  }
  async function responderMensagens(variables: object, lista: Mensagem[]): Promise<void> {
    await ate(() => {
      const pedido = api.expectOne(MENSAGENS);
      expect(pedido.operation.variables).toEqual({ conversaId: 'c1', ...variables });
      pedido.flushData({ mensagens: lista });
    });
  }

  it('CA08: mostra a pessoa, o imóvel e as mensagens em ordem, com quem enviou e quando', async () => {
    expect(texto()).toContain('Carregando conversa...');
    await abrir([
      mensagem(1, { texto: 'Aceita gato?' }),
      mensagem(2, { texto: 'Aceito.\nAté dois.', minha: true }),
    ]);

    expect(tela().querySelector('h1')!.textContent).toBe('Rita');
    const imovel = tela().querySelector('.imovel')!;
    expect(imovel.textContent).toContain('Casa em Campeche');
    expect(imovel.textContent).toContain('Florianópolis');
    expect(imovel.querySelector('a')!.getAttribute('href')).toBe('/imoveis/a1');
    expect(imovel.querySelector('img')!.getAttribute('src')).toBe('/fotos/f1');
    expect(itens().map((item) => item.querySelector('strong')!.textContent)).toEqual([
      'Rita',
      'Você',
    ]);
    expect(itens().map((item) => item.className)).toEqual(['', 'minha']);
    expect(itens()[0].textContent).toContain('24/12/2026');
    expect(itens()[1].querySelector('.texto')!.textContent).toBe('Aceito.\nAté dois.');
  });

  it('CA09: código e endereço aparecem como foram digitados, sem link', async () => {
    const digitado = 'Oi\n\n<b>oi</b> https://exemplo.example.com/a?b=1';
    await abrir([mensagem(1, { texto: digitado })]);

    const conteudo = itens()[0].querySelector('.texto')!;
    expect(conteudo.textContent).toBe(digitado);
    expect(conteudo.children).toHaveLength(0);
  });

  it('CA14: o imóvel inativo aparece como tal, sem link, e o envio continua aberto', async () => {
    await abrir([mensagem(1)], { imovel: { ...CASA, ativo: false, capa: null } });

    const imovel = tela().querySelector('.imovel')!;
    expect(imovel.textContent).toContain('Inativo');
    expect(imovel.querySelector('a')).toBeNull();
    expect(imovel.querySelector('img')!.getAttribute('src')).toBe('/sem-foto.svg');
    expect(campo().readOnly).toBe(false);
  });

  it('CA08: Enter envia, e a tela mostra o que veio depois da última, inclusive do outro', async () => {
    await abrir([mensagem(1)]);
    digitar('  Aceito.\nAté dois. ');
    expect(teclarEnter().defaultPrevented).toBe(true);

    const pedido = api.expectOne(ENVIAR_MENSAGEM);
    expect(pedido.operation.variables).toEqual({
      conversaId: 'c1',
      dados: { texto: 'Aceito.\nAté dois.' },
    });
    expect(botao('Enviando...').disabled).toBe(true);
    // Segurar o Enter não manda duas vezes.
    teclarEnter();
    api.expectNone(ENVIAR_MENSAGEM);
    pedido.flushData({ enviarMensagem: true });

    // A do outro foi gravada um instante antes da própria.
    await responderMensagens({ depoisDe: 1 }, [mensagem(2), mensagem(3, { minha: true })]);
    await ate(() => expect(numeros()).toEqual([1, 2, 3]));
    expect(campo().value).toBe('');
    expect(campo().readOnly).toBe(false);
    expect(document.activeElement).toBe(campo());
  });

  it.each([
    ['Shift+Enter', { shiftKey: true }],
    ['o Enter que confirma um acento', { isComposing: true }],
    ['o Enter que confirma um acento no Safari', { keyCode: 229 }],
  ])('CA08: %s não envia', async (_tecla, opcoes) => {
    await abrir([mensagem(1)]);
    digitar('Aceito');

    expect(teclarEnter(opcoes).defaultPrevented).toBe(false);
    api.expectNone(ENVIAR_MENSAGEM);
  });

  it('CA10: recusa texto só com espaços e com 1001 caracteres, e envia com 1000', async () => {
    await abrir([mensagem(1)]);
    const motivo = () => tela().querySelector('#erro-da-mensagem')!.textContent;
    digitar('  \n ');
    botao('Enviar').click();
    fixture.detectChanges();
    expect(motivo()).toBe('Escreva uma mensagem.');

    digitar('a'.repeat(1001));
    expect(motivo()).toBe('');
    teclarEnter();
    expect(motivo()).toBe('Use até 1000 caracteres. Esta mensagem tem 1001.');
    expect(campo().value).toHaveLength(1001);
    api.expectNone(ENVIAR_MENSAGEM);

    digitar('🏠'.repeat(1001));
    teclarEnter();
    expect(motivo()).toBe('Use até 1000 caracteres. Esta mensagem tem 1001.');
    api.expectNone(ENVIAR_MENSAGEM);

    // Os espaços das pontas não são gravados, e por isso não contam.
    digitar(` ${'🏠'.repeat(1000)} `);
    teclarEnter();
    api.expectOne(ENVIAR_MENSAGEM);
  });

  it('CA11: se o envio falha, avisa, mantém o texto e deixa tentar de novo', async () => {
    await abrir([mensagem(1)]);
    digitar('Aceito gato');
    teclarEnter();
    api.expectOne(ENVIAR_MENSAGEM).networkError(falha());
    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
    expect(campo().value).toBe('Aceito gato');
    expect(document.activeElement).toBe(campo());

    botao('Enviar').click();
    api.expectOne(ENVIAR_MENSAGEM).flushData({ enviarMensagem: true });
    await responderMensagens({ depoisDe: 1 }, [mensagem(2, { minha: true })]);
    await ate(() => expect(numeros()).toEqual([1, 2]));
    expect(texto()).not.toContain('Não foi possível');
  });

  it('CA26: o excesso é avisado sem perder o texto', async () => {
    await abrir([mensagem(1)]);
    digitar('Mais uma');
    teclarEnter();
    api.expectOne(ENVIAR_MENSAGEM).flush(recusa('MUITAS_MENSAGENS', 'Espere um minuto.'));

    await ate(() => expect(texto()).toContain('Espere um minuto.'));
    expect(campo().value).toBe('Mais uma');
  });

  it('CA12: traz as anteriores de 30 em 30, sem repetir nem pular nenhuma', async () => {
    await abrir(mensagens(41, 70));
    const sequencia = (de: number) => mensagens(de, 70).map(({ numero }) => numero);

    botao('Ver mensagens anteriores').click();
    fixture.detectChanges();
    // Outro clique durante a espera não pede de novo.
    botao('Carregando mensagens...').click();
    await responderMensagens({ antesDe: 41 }, mensagens(11, 40));
    await ate(() => expect(numeros()).toEqual(sequencia(11)));

    botao('Ver mensagens anteriores').click();
    await responderMensagens({ antesDe: 11 }, mensagens(1, 10));
    await ate(() => expect(numeros()).toEqual(sequencia(1)));
    expect(botao('Ver mensagens anteriores')).toBeUndefined();
  });

  it('se as anteriores falham, avisa e deixa tentar de novo', async () => {
    await abrir(mensagens(2, 31));
    botao('Ver mensagens anteriores').click();
    api.expectOne(MENSAGENS).networkError(falha());
    await ate(() =>
      expect(texto()).toContain('Não foi possível carregar as mensagens anteriores.'),
    );
    expect(itens()).toHaveLength(30);

    botao('Ver mensagens anteriores').click();
    await responderMensagens({ antesDe: 2 }, [mensagem(1)]);
    await ate(() => expect(itens()).toHaveLength(31));
    expect(texto()).not.toContain('Não foi possível');
  });

  it('CA23: se não carregar, avisa e oferece tentar de novo', async () => {
    await ate(() => api.expectOne(CONVERSA).networkError(falha()));
    await ate(() => expect(texto()).toContain('Não foi possível carregar a conversa.'));

    botao('Tentar de novo').click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(tela().querySelector('.corpo'));
    await abrir([mensagem(1)]);
    expect(texto()).not.toContain('Não foi possível');
  });

  it('CA24: a que não existe ou é de outras pessoas não oferece tentar de novo', async () => {
    await ate(() =>
      api.expectOne(CONVERSA).flush(recusa('CONVERSA_NAO_ENCONTRADA', 'Conversa não encontrada.')),
    );

    await ate(() => expect(texto()).toContain('Conversa não encontrada'));
    expect(tela().querySelector('button')).toBeNull();
    expect(tela().querySelector('textarea')).toBeNull();
  });
});
