import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ANUNCIO } from '../../anuncios/anuncios.query';
import { ANUNCIO_ABERTO } from '../../imoveis/imovel.exemplo';
import { CONVERSA_INICIADA } from '../conversa-iniciada';
import { recusa } from '../conversa.exemplo';
import { INICIAR_CONVERSA } from '../conversas.mutation';
import { CONVERSA_SOBRE_IMOVEL } from '../conversas.query';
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
    fixture = TestBed.createComponent(NovaConversa);
    fixture.componentRef.setInput('id', 'a1');
    // Fora da página, o campo não recebe o foco.
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const campo = () => tela().querySelector('textarea');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const existente = (conversaSobreImovel: string | null) =>
    ate(() => {
      const pedido = api.expectOne(CONVERSA_SOBRE_IMOVEL);
      expect(pedido.operation.variables).toEqual({ imovelId: 'a1' });
      pedido.flushData({ conversaSobreImovel });
    });
  const anuncio = (meu = false) =>
    ate(() => api.expectOne(ANUNCIO).flushData({ anuncio: { ...ANUNCIO_ABERTO, meu } }));

  it('CA02 e CA05: mostra o assunto, pronta para escrever, e abrir não grava nada', async () => {
    expect(texto()).toContain('Carregando conversa...');
    await existente(null);
    await anuncio();

    await ate(() => expect(tela().querySelector('h1')!.textContent).toBe('Pancho'));
    expect(texto()).toContain('Apartamento em Centro');
    expect(texto()).toContain('Envie a primeira mensagem');
    expect(document.activeElement).toBe(campo());
    api.expectNone(INICIAR_CONVERSA);
    api.verify();
  });

  it('CA05: a primeira mensagem cria a conversa, que ocupa o lugar desta tela no histórico', async () => {
    await existente(null);
    await anuncio();
    await ate(() => expect(campo()).not.toBeNull());
    campo()!.value = 'Aceita gato?';
    campo()!.dispatchEvent(new Event('input'));
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();

    const pedido = api.expectOne(INICIAR_CONVERSA);
    expect(pedido.operation.variables).toEqual({
      imovelId: 'a1',
      dados: { texto: 'Aceita gato?' },
    });
    pedido.flushData({ iniciarConversa: 'c1' });
    await ate(() => expect(navegar).toHaveBeenCalled());
    const [destino, opcoes] = navegar.mock.calls[0];
    expect(String(destino)).toBe('/conversas/c1');
    expect(opcoes).toMatchObject({ replaceUrl: true, info: CONVERSA_INICIADA });
  });

  it('CA06: se já existe uma, vai para ela sem consultar o imóvel, que pode estar inativo', async () => {
    await existente('c1');

    await ate(() =>
      expect(navegar).toHaveBeenCalledExactlyOnceWith('/conversas/c1', { replaceUrl: true }),
    );
    api.expectNone(ANUNCIO);
  });

  it('CA03: no próprio imóvel, vai para a tela dele', async () => {
    await existente(null);
    await anuncio(true);

    await ate(() =>
      expect(navegar).toHaveBeenCalledExactlyOnceWith('/imoveis/a1', { replaceUrl: true }),
    );
    expect(campo()).toBeNull();
  });

  it('imóvel inativo ou que não existe: avisa, sem campo', async () => {
    await existente(null);
    await ate(() =>
      api.expectOne(ANUNCIO).flush(recusa('IMOVEL_INDISPONIVEL', 'Imóvel indisponível.')),
    );

    await ate(() => expect(texto()).toContain('Este imóvel não está mais disponível'));
    expect(campo()).toBeNull();
  });

  it('RN12: se o imóvel for inativado antes do envio, mostra o motivo e mantém o texto', async () => {
    await existente(null);
    await anuncio();
    await ate(() => expect(campo()).not.toBeNull());
    campo()!.value = 'Aceita gato?';
    campo()!.dispatchEvent(new Event('input'));
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    api
      .expectOne(INICIAR_CONVERSA)
      .flush(recusa('IMOVEL_INDISPONIVEL', 'Este imóvel não está mais disponível.'));

    await ate(() => expect(texto()).toContain('Este imóvel não está mais disponível.'));
    expect(campo()!.value).toBe('Aceita gato?');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('CA23: se não carregar, avisa e oferece tentar de novo', async () => {
    await ate(() => api.expectOne(CONVERSA_SOBRE_IMOVEL).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível carregar a conversa.'));

    tela().querySelector('button')!.click();
    await existente(null);
    await anuncio();
    await ate(() => expect(campo()).not.toBeNull());
  });
});
