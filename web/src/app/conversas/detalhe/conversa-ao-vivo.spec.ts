import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ContagensService } from '../../contagens/contagens.service';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { COM_A_RITA, mensagem, mensagens, recusa } from '../conversa.exemplo';
import { ENVIAR_MENSAGEM, MARCAR_CONVERSA_COMO_LIDA } from '../conversas.mutation';
import { CONVERSA, Mensagem, MENSAGENS } from '../conversas.query';
import { DetalheConversa } from './detalhe-conversa';

const PANCHO: Proprietario = { id: 'p1', nome: 'Pancho' };

/** Sempre pela tela do Pancho, com a Rita do outro lado. */
describe('DetalheConversa ao vivo', () => {
  const proprietario = signal<Proprietario | null>(null);
  const atualizarAposLeitura = vi.fn();
  let api: ApolloTestingController;
  let fixture: ComponentFixture<DetalheConversa>;
  let escondida: boolean;

  beforeEach(() => {
    vi.useFakeTimers();
    escondida = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => escondida);
    proprietario.set(PANCHO);
    atualizarAposLeitura.mockClear();
    TestBed.configureTestingModule({
      imports: [DetalheConversa, ApolloTestingModule],
      providers: [
        provideRouter([]),
        { provide: SessaoService, useValue: { proprietario } },
        { provide: ContagensService, useValue: { atualizarAposLeitura } },
      ],
    });
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(DetalheConversa);
    fixture.componentRef.setInput('id', 'c1');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const numeros = () =>
    [...tela().querySelectorAll('.texto')].map((texto) => Number(texto.textContent!.split(' ')[1]));
  const campo = () => tela().querySelector('textarea')!;
  async function passar(ms: number): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }
  async function mostrarAba(visivel: boolean): Promise<void> {
    escondida = !visivel;
    document.dispatchEvent(new Event('visibilitychange'));
    await passar(0);
  }
  async function abrir(lista: Mensagem[]): Promise<void> {
    await passar(0);
    api.expectOne(CONVERSA).flushData({ conversa: COM_A_RITA, mensagens: lista });
    await passar(0);
  }
  /** Responde ao pedido de novas, que tem de ser a partir da última mostrada. */
  async function chegar(depoisDe: number, lista: Mensagem[]): Promise<void> {
    const pedido = api.expectOne(MENSAGENS);
    expect(pedido.operation.variables).toEqual({ conversaId: 'c1', depoisDe });
    pedido.flushData({ mensagens: lista });
    await passar(0);
  }
  /** Confirma a leitura até a mensagem `ate`. */
  async function confirmarLeitura(ate: number, restantes = 0): Promise<void> {
    const pedido = api.expectOne(MARCAR_CONVERSA_COMO_LIDA);
    expect(pedido.operation.variables).toEqual({ conversaId: 'c1', ate });
    pedido.flushData({ marcarConversaComoLida: restantes });
    await passar(0);
  }
  function digitar(valor: string): void {
    campo().value = valor;
    campo().dispatchEvent(new Event('input'));
  }

  it('CA17: a mensagem do outro aparece em até 5 segundos, já lida', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    await passar(2999);
    api.expectNone(MENSAGENS);
    await passar(1);
    await chegar(1, [mensagem(2)]);

    expect(numeros()).toEqual([1, 2]);
    await confirmarLeitura(2, 3);
    expect(atualizarAposLeitura).toHaveBeenLastCalledWith({ mensagensNaoLidas: 3 });
    expect(tela().querySelector('[role=status]')!.textContent).toContain(
      'Nova mensagem de Rita: Mensagem 2',
    );
  });

  it('CA20: abrir marca até a última, o que inclui as que não foram carregadas', async () => {
    await abrir(mensagens(16, 45));

    await confirmarLeitura(45);
    api.expectNone(MARCAR_CONVERSA_COMO_LIDA);
  });

  it('a própria mensagem não é marcada como lida', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    await passar(3000);
    await chegar(1, [mensagem(2, { minha: true })]);

    expect(numeros()).toEqual([1, 2]);
    api.expectNone(MARCAR_CONVERSA_COMO_LIDA);
  });

  it('CA19: com a aba escondida não busca nem marca, e na volta atualiza na hora', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    await mostrarAba(false);
    await passar(60_000);
    api.expectNone(MENSAGENS);

    await mostrarAba(true);
    await chegar(1, [mensagem(2)]);
    expect(numeros()).toEqual([1, 2]);
    await confirmarLeitura(2);
  });

  it('CA19: a que chega no instante em que a aba é escondida só é lida na volta', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    await passar(3000);
    await mostrarAba(false);
    await chegar(1, [mensagem(2)]);
    expect(numeros()).toEqual([1, 2]);
    await passar(60_000);
    api.expectNone(MARCAR_CONVERSA_COMO_LIDA);

    await mostrarAba(true);
    await confirmarLeitura(2);
  });

  it('se marcar como lida falhar, tenta de novo sozinha', async () => {
    await abrir([mensagem(1)]);
    api.expectOne(MARCAR_CONVERSA_COMO_LIDA).networkError(new Error('sem conexão'));
    await passar(2999);
    api.expectNone(MARCAR_CONVERSA_COMO_LIDA);
    await passar(1);

    await confirmarLeitura(1);
    expect(atualizarAposLeitura).toHaveBeenCalledOnce();
  });

  it('CA12: a que chega durante a busca das anteriores não se repete nem é pulada', async () => {
    await abrir(mensagens(41, 70));
    tela().querySelector<HTMLButtonElement>('.anteriores button')!.click();
    const anteriores = api.expectOne(MENSAGENS);
    await passar(3000);
    await chegar(70, [mensagem(71)]);
    anteriores.flushData({ mensagens: mensagens(11, 40) });
    await passar(0);

    expect(numeros()).toEqual(mensagens(11, 71).map(({ numero }) => numero));
  });

  it('RN29: se vierem 30, pergunta em seguida pelas que faltam', async () => {
    await abrir([mensagem(1)]);
    await passar(3000);
    await chegar(1, mensagens(2, 31));
    await chegar(31, mensagens(32, 40));

    expect(numeros()).toEqual(mensagens(1, 40).map(({ numero }) => numero));
    api.expectNone(MENSAGENS);
  });

  it('depois de enviar, a resposta que estava no caminho não repete mensagens', async () => {
    await abrir([mensagem(1)]);
    await passar(3000);
    const atrasada = api.expectOne(MENSAGENS);
    digitar('Aceito');
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    api.expectOne(ENVIAR_MENSAGEM).flushData({ enviarMensagem: true });
    await passar(0);
    const nova = mensagem(2, { minha: true });
    await vi.advanceTimersByTimeAsync(0);
    await chegar(1, [nova]);
    atrasada.flushData({ mensagens: [nova] });
    await passar(0);

    expect(numeros()).toEqual([1, 2]);
  });

  it('CA23: a falha da verificação não muda nada, e a próxima busca as mesmas', async () => {
    await abrir([mensagem(1)]);
    digitar('Ainda escrevendo');
    await passar(3000);
    api.expectOne(MENSAGENS).networkError(new Error('sem conexão'));
    await passar(0);
    expect(tela().textContent).not.toContain('Não foi possível');
    expect(campo().value).toBe('Ainda escrevendo');

    await passar(3000);
    await chegar(1, [mensagem(2)]);
    expect(numeros()).toEqual([1, 2]);
    expect(campo().value).toBe('Ainda escrevendo');
  });

  it('um pedido sem resposta é abandonado, e não há dois ao mesmo tempo', async () => {
    await abrir([mensagem(1)]);
    await passar(3000);
    api.expectOne(MENSAGENS);
    await passar(9000);
    api.expectNone(MENSAGENS);

    await passar(3000);
    await chegar(1, [mensagem(2)]);
    expect(numeros()).toEqual([1, 2]);
  });

  it('CA27: quando a sessão vence, a tela e o texto ficam, sem novas consultas', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    digitar('Ainda escrevendo');
    await passar(3000);
    const pedido = api.expectOne(MENSAGENS);
    // É o que diz ao link do Apollo para não ir ao login.
    expect(pedido.operation.getContext()['emSegundoPlano']).toBe(true);
    pedido.flush(recusa('NAO_AUTENTICADO', 'Entre para continuar.'));
    proprietario.set(null);
    await passar(60_000);

    api.expectNone(MENSAGENS);
    api.expectNone(MARCAR_CONVERSA_COMO_LIDA);
    expect(numeros()).toEqual([1]);
    expect(campo().value).toBe('Ainda escrevendo');

    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const envio = api.expectOne(ENVIAR_MENSAGEM);
    expect(envio.operation.getContext()['emSegundoPlano']).toBeUndefined();
  });

  it('RN30: ver as anteriores com a sessão vencida também não tira a pessoa da tela', async () => {
    await abrir([mensagem(2)]);
    await confirmarLeitura(2);
    digitar('Ainda escrevendo');
    tela().querySelector<HTMLButtonElement>('.anteriores button')!.click();
    const pedido = api.expectOne(MENSAGENS);
    expect(pedido.operation.getContext()['emSegundoPlano']).toBe(true);
    pedido.flush(recusa('NAO_AUTENTICADO', 'Entre para continuar.'));
    proprietario.set(null);
    await passar(0);

    expect(tela().textContent).toContain('Não foi possível carregar as mensagens anteriores.');
    expect(numeros()).toEqual([2]);
    expect(campo().value).toBe('Ainda escrevendo');
  });

  it('ao sair da tela, para de consultar', async () => {
    await abrir([mensagem(1)]);
    await confirmarLeitura(1);
    fixture.destroy();
    await vi.advanceTimersByTimeAsync(60_000);

    api.expectNone(MENSAGENS);
  });
});
