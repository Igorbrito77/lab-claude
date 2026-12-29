import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { CONVERSA_INICIADA } from '../conversa-iniciada';
import { participante, recusa } from '../conversa.exemplo';
import { INICIAR_CONVERSA } from '../conversas.mutation';
import { Com, INICIO_DE_CONVERSA } from '../conversas.query';
import { NovaConversa } from './nova-conversa';

describe('NovaConversa', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<NovaConversa>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NovaConversa, ApolloTestingModule],
      providers: [provideRouter([])],
    });
    api = TestBed.inject(ApolloTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  function abrir(com: Com = 'proprietario'): void {
    fixture = TestBed.createComponent(NovaConversa);
    fixture.componentRef.setInput('com', com);
    fixture.componentRef.setInput('id', 'a1');
    // Fora da página, o campo não recebe o foco.
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
  }

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const campo = () => tela().querySelector('textarea');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const responder = (conversaId: string | null, com: Com = 'proprietario') =>
    ate(() => {
      const pedido = api.expectOne(INICIO_DE_CONVERSA[com]);
      expect(pedido.operation.variables).toEqual({ id: 'a1' });
      const nome = com === 'proprietario' ? 'Pancho' : 'Rita';
      pedido.flushData({ inicio: { conversaId, outro: participante(nome) } });
    });
  const recusar = (codigo: string, mensagem: string, com: Com = 'proprietario') =>
    ate(() => api.expectOne(INICIO_DE_CONVERSA[com]).flush(recusa(codigo, mensagem)));
  async function mandar(mensagem: string): Promise<void> {
    await ate(() => expect(campo()).not.toBeNull());
    campo()!.value = mensagem;
    campo()!.dispatchEvent(new Event('input'));
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
  }

  it('CA02 e CA05: mostra com quem é, pronta para escrever, e abrir não grava nada', async () => {
    abrir();
    expect(texto()).toContain('Carregando conversa...');
    await responder(null);

    await ate(() => expect(tela().querySelector('h1')!.textContent).toBe('Pancho'));
    expect(tela().querySelector('a')!.getAttribute('href')).toBe('/imoveis/a1');
    expect(texto()).toContain('Envie a primeira mensagem');
    expect(document.activeElement).toBe(campo());
    api.verify();
  });

  it.each<Com>(['proprietario', 'candidato'])(
    'CA05: a primeira mensagem ao %s cria a conversa, que ocupa o lugar desta tela no histórico',
    async (com) => {
      abrir(com);
      await responder(null, com);
      await mandar('Aceita gato?');

      const pedido = api.expectOne(INICIAR_CONVERSA[com]);
      expect(pedido.operation.variables).toEqual({ id: 'a1', dados: { texto: 'Aceita gato?' } });
      pedido.flushData({ iniciada: 'c1' });
      await ate(() => expect(navegar).toHaveBeenCalled());
      const [destino, opcoes] = navegar.mock.calls[0];
      expect(String(destino)).toBe('/conversas/c1');
      expect(opcoes).toMatchObject({ replaceUrl: true, info: CONVERSA_INICIADA });
    },
  );

  it.each<Com>(['proprietario', 'candidato'])(
    'CA06: se já conversa com o %s, vai para a conversa',
    async (com) => {
      abrir(com);
      await responder('c1', com);

      await ate(() =>
        expect(navegar).toHaveBeenCalledExactlyOnceWith('/conversas/c1', { replaceUrl: true }),
      );
      expect(campo()).toBeNull();
    },
  );

  it('CA03: no próprio imóvel, vai para a tela dele', async () => {
    abrir();
    await recusar('CONVERSA_NO_PROPRIO_IMOVEL', 'Este imóvel é seu.');

    await ate(() =>
      expect(navegar).toHaveBeenCalledExactlyOnceWith('/imoveis/a1', { replaceUrl: true }),
    );
    expect(campo()).toBeNull();
  });

  it.each<[Com, string, string, string]>([
    ['proprietario', 'IMOVEL_INDISPONIVEL', 'Imóvel indisponível', '/imoveis/a1'],
    ['candidato', 'CANDIDATO_NAO_ENCONTRADO', 'Candidato não encontrado', '/candidatos?pedido=a1'],
    ['candidato', 'CANDIDATO_SEM_CONTA', 'Candidato sem conta', '/candidatos?pedido=a1'],
  ])('%s, %s: diz o motivo, sem campo', async (com, codigo, titulo, volta) => {
    abrir(com);
    await recusar(codigo, 'O motivo da API.', com);

    await ate(() => expect(tela().querySelector('h1')!.textContent).toBe(titulo));
    expect(tela().querySelector('[role=alert]')!.textContent).toBe('O motivo da API.');
    expect(tela().querySelector('a')!.getAttribute('href')).toBe(volta);
    expect(campo()).toBeNull();
    expect(tela().querySelector('button')).toBeNull();
  });

  it('RN12: se o imóvel for inativado antes do envio, mostra o motivo e mantém o texto', async () => {
    abrir();
    await responder(null);
    await mandar('Aceita gato?');
    api
      .expectOne(INICIAR_CONVERSA.proprietario)
      .flush(recusa('IMOVEL_INDISPONIVEL', 'Este imóvel não está mais disponível.'));

    await ate(() => expect(texto()).toContain('Este imóvel não está mais disponível.'));
    expect(campo()!.value).toBe('Aceita gato?');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('CA23: se não carregar, avisa e oferece tentar de novo', async () => {
    abrir();
    await ate(() =>
      api.expectOne(INICIO_DE_CONVERSA.proprietario).networkError(new Error('sem conexão')),
    );
    await ate(() => expect(texto()).toContain('Não foi possível carregar a conversa.'));

    tela().querySelector('button')!.click();
    await responder(null);
    await ate(() => expect(campo()).not.toBeNull());
  });
});
