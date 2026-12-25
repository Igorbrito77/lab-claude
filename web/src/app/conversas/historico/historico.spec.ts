import { ComponentFixture, TestBed } from '@angular/core/testing';
import { mensagem, mensagens } from '../conversa.exemplo';
import { Mensagem } from '../conversas.query';
import { Historico } from './historico';

const ALTURA_DA_MENSAGEM = 100;
const ALTURA_DA_AREA = 300;

describe('Historico', () => {
  let fixture: ComponentFixture<Historico>;
  /** Avisa que a área mudou de tamanho. */
  let mudarTamanho: () => void;

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(aoMudar: () => void) {
          mudarTamanho = aoMudar;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    // O jsdom não calcula layout: cada mensagem vale 100 px, e a área mostra três.
    const itens = (elemento: Element) => elemento.querySelectorAll('li').length;
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return [...(this.parentElement?.children ?? [])].indexOf(this) * ALTURA_DA_MENSAGEM;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(ALTURA_DA_AREA);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return itens(this) * ALTURA_DA_MENSAGEM;
    });
    fixture = TestBed.createComponent(Historico);
    fixture.componentRef.setInput('outro', 'Rita');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const area = () => tela().querySelector<HTMLElement>('.area')!;
  const nova = () => tela().querySelector<HTMLButtonElement>('.nova');
  const aviso = () => tela().querySelector('[role=status]')!.textContent!.trim();
  function mostrar(lista: Mensagem[]): void {
    fixture.componentRef.setInput('mensagens', lista);
    fixture.detectChanges();
  }
  /** Em pixels a partir do começo. O jsdom não limita a rolagem ao fim. */
  function rolar(posicao: number): void {
    area().scrollTop = posicao;
    area().dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
  }

  it('RN08: abre no fim, sem anunciar as mensagens que já existiam', () => {
    mostrar(mensagens(1, 30));

    expect(area().scrollTop).toBe(3000);
    expect(aviso()).toBe('');
  });

  it('CA12: as anteriores entram sem tirar do lugar o que a pessoa lê', () => {
    mostrar(mensagens(41, 70));
    rolar(250);
    mostrar(mensagens(11, 70));

    expect(area().scrollTop).toBe(3250);
    expect(nova()).toBeNull();
    expect(aviso()).toBe('');
  });

  it('CA12: o lugar também é mantido se uma nova chega junto com as anteriores', () => {
    mostrar(mensagens(41, 70));
    rolar(0);
    mostrar(mensagens(11, 71));

    expect(area().scrollTop).toBe(3000);
    expect(nova()).not.toBeNull();
  });

  it('sem mais anteriores, o botão some, e o foco vai para as mensagens', () => {
    mostrar(mensagens(2, 31));
    tela().querySelector<HTMLButtonElement>('.anteriores button')!.focus();
    mostrar(mensagens(1, 31));

    expect(tela().querySelector('.anteriores')).toBeNull();
    expect(document.activeElement).toBe(area());
  });

  it('CA18: quem lê as antigas fica onde está e vê "Nova mensagem", que leva ao fim', () => {
    mostrar(mensagens(1, 30));
    rolar(0);
    mostrar(mensagens(1, 31));
    expect(area().scrollTop).toBe(0);
    expect(nova()!.textContent!.trim()).toBe('Nova mensagem');

    nova()!.click();
    fixture.detectChanges();
    expect(area().scrollTop).toBe(3100);
    expect(nova()).toBeNull();
    expect(document.activeElement).toBe(area());
  });

  it('CA18: rolar até o fim também tira o aviso', () => {
    mostrar(mensagens(1, 30));
    rolar(0);
    mostrar(mensagens(1, 31));
    rolar(1500);
    expect(nova()).not.toBeNull();

    rolar(2800);
    expect(nova()).toBeNull();
  });

  it('quem está no fim acompanha a mensagem nova', () => {
    mostrar(mensagens(1, 30));
    // Falta menos do que a folga.
    rolar(2650);
    mostrar(mensagens(1, 31));

    expect(area().scrollTop).toBe(3100);
    expect(nova()).toBeNull();
  });

  it('quando a área encolhe, quem estava no fim continua nele, e quem lia as antigas não sai do lugar', () => {
    mostrar(mensagens(1, 30));
    rolar(2690);
    mudarTamanho();
    expect(area().scrollTop).toBe(3000);

    rolar(500);
    mudarTamanho();
    expect(area().scrollTop).toBe(500);
  });

  it('RN10: quem envia vai ao fim, mesmo que estivesse lendo as antigas', () => {
    mostrar(mensagens(1, 30));
    rolar(0);
    mostrar([...mensagens(1, 31), mensagem(32, { minha: true })]);

    expect(area().scrollTop).toBe(3200);
    expect(nova()).toBeNull();
  });

  it('o leitor de tela anuncia só o que chega, inclusive dois textos iguais', () => {
    mostrar(mensagens(1, 2));
    mostrar([...mensagens(1, 2), mensagem(3, { texto: 'ok' })]);
    expect(aviso()).toBe('Nova mensagem de Rita: ok');
    const anterior = tela().querySelector('[role=status] span');

    mostrar([...mensagens(1, 2), mensagem(3, { texto: 'ok' }), mensagem(4, { texto: 'ok' })]);
    expect(aviso()).toBe('Nova mensagem de Rita: ok');
    expect(tela().querySelector('[role=status] span')).not.toBe(anterior);

    mostrar([...mensagens(1, 4), mensagem(5, { minha: true })]);
    expect(aviso()).toBe('Mensagem enviada.');
  });
});
