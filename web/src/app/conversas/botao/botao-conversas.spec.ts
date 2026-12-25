import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CONTAGENS } from '../../contagens/contagens.query';
import { ContagensService } from '../../contagens/contagens.service';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { BotaoConversas } from './botao-conversas';

/** O intervalo, a aba escondida e a falha da verificação são provados no sino, que usa a mesma. */
describe('BotaoConversas', () => {
  const proprietario = signal<Proprietario | null>(null);
  let api: ApolloTestingController;
  let fixture: ComponentFixture<BotaoConversas>;

  beforeEach(async () => {
    vi.useFakeTimers();
    proprietario.set({ id: 'p1', nome: 'Pancho' });
    TestBed.configureTestingModule({
      imports: [BotaoConversas, ApolloTestingModule],
      providers: [{ provide: SessaoService, useValue: { proprietario } }, provideRouter([])],
    });
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(BotaoConversas);
    await passar(0);
  });
  afterEach(() => vi.useRealTimers());

  const link = () => (fixture.nativeElement as HTMLElement).querySelector('a')!;
  const contador = () => link().querySelector('app-contador:not([hidden])')?.textContent;
  async function passar(ms: number): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }
  async function responder(mensagensNaoLidas: number, notificacoesNaoLidas = 0): Promise<void> {
    api.expectOne(CONTAGENS).flushData({ mensagensNaoLidas, notificacoesNaoLidas });
    await passar(0);
  }

  it('leva às conversas e, sem não lidas, não mostra número', async () => {
    await responder(0, 7);

    expect(link().getAttribute('href')).toBe('/conversas');
    expect(link().ariaLabel).toBe('Conversas');
    expect(contador()).toBeUndefined();
  });

  it('CA16: o número muda em até 10 segundos, com "99+" acima de 99, e não mexe no sino', async () => {
    await responder(0, 2);
    for (const [quantas, mostrado, rotulo] of [
      [1, '1', 'Conversas (1 mensagem não lida)'],
      [4, '4', 'Conversas (4 mensagens não lidas)'],
      [99, '99', 'Conversas (99 mensagens não lidas)'],
      [100, '99+', 'Conversas (99+ mensagens não lidas)'],
    ] as const) {
      await passar(5000);
      await responder(quantas, 2);
      expect(contador()).toBe(mostrado);
      expect(link().ariaLabel).toBe(rotulo);
      expect(TestBed.inject(ContagensService).notificacoes()).toBe(2);
    }
  });

  it('CA17: depois da leitura, a resposta que estava no caminho não traz o número antigo', async () => {
    await responder(3);
    await passar(5000);
    const atrasada = api.expectOne(CONTAGENS);
    TestBed.inject(ContagensService).atualizarAposLeitura({ mensagensNaoLidas: 0 });
    await passar(0);
    expect(contador()).toBeUndefined();

    atrasada.flushData({ mensagensNaoLidas: 3, notificacoesNaoLidas: 0 });
    await passar(0);
    expect(contador()).toBeUndefined();
  });
});
