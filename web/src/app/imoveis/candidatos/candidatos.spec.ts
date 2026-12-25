import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { MARCAR_COMO_LIDAS } from '../../notificacoes/notificacoes.mutation';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
import { IMOVEL } from '../imovel.exemplo';
import { Candidatos } from './candidatos';
import { Candidato, CANDIDATOS } from './candidatos.query';

const RITA: Candidato & { __typename: 'Candidato' } = {
  __typename: 'Candidato',
  id: 'c1',
  nome: 'Rita',
  telefone: '31999990000',
  email: 'rita@example.com',
  mensagem: 'Aceita gato?',
  criadoEm: '2026-12-24T15:30:00.000Z',
  lido: true,
};

describe('Candidatos', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<Candidatos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Candidatos, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(Candidatos);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const responder = (candidatos: Candidato[], ativo = true) =>
    ate(() => {
      const pedido = api.expectOne(CANDIDATOS);
      expect(pedido.operation.variables).toEqual({ imovelId: 'a1' });
      pedido.flushData({ meuImovel: { ...IMOVEL, ativo }, candidatos });
    });

  it('CA18 da 005: o link de volta mantém os filtros da lista', async () => {
    await TestBed.inject(Router).navigateByUrl('/?tipo=APARTAMENTO&situacao=INATIVO');
    fixture.detectChanges();

    expect(tela().querySelector('a')!.getAttribute('href')).toBe(
      '/meus-imoveis?tipo=APARTAMENTO&situacao=INATIVO',
    );
  });

  it('CA23, RN26: mostra os dados de cada um, na ordem da API', async () => {
    await responder([RITA, { ...RITA, id: 'c2', nome: 'Beto', mensagem: null }]);

    await ate(() => expect(texto()).toMatch(/Rita.*Beto/));
    expect(texto()).toContain('Rua São João, 10, Apto 2, Centro, São Paulo/SP');
    expect(texto()).toContain('(31) 99999-0000');
    expect(texto()).toContain('Aceita gato?');
    expect(texto()).toContain('24/12/2026');
    expect(tela().querySelector('a[href="mailto:rita@example.com"]')).not.toBeNull();
    expect(tela().querySelector('a[href="tel:+5531999990000"]')).not.toBeNull();
  });

  it('CA26: funciona para imóvel inativo', async () => {
    await responder([RITA], false);

    await ate(() => expect(texto()).toContain('(inativo)'));
    expect(texto()).toContain('Rita');
  });

  it('CA10 da 003: ao abrir, marca como lidos só os que ainda não eram', async () => {
    await responder([{ ...RITA, id: 'c3', lido: false }, { ...RITA, id: 'c2', lido: false }, RITA]);

    await ate(() => {
      const pedido = api.expectOne(MARCAR_COMO_LIDAS);
      expect(pedido.operation.variables).toEqual({ ids: ['c3', 'c2'] });
      pedido.flushData({ marcarNotificacoesComoLidas: 4 });
    });
    await ate(() => expect(TestBed.inject(NotificacoesService).naoLidas()).toBe(4));
  });

  it('RN09 da 003: sem nenhum novo, não chama a API', async () => {
    await responder([RITA]);

    await ate(() => expect(texto()).toContain('Rita'));
    await fixture.whenStable();
    api.expectNone(MARCAR_COMO_LIDAS);
  });

  it('a falha ao marcar como lido não atrapalha a lista', async () => {
    await responder([{ ...RITA, lido: false }]);
    await ate(() => api.expectOne(MARCAR_COMO_LIDAS).networkError(new Error('sem conexão')));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(texto()).toContain('Rita');
    expect(tela().querySelector('[role="alert"]')).toBeNull();
  });

  it('CA09 da 003: com a tela aberta, o clique na notificação busca a lista de novo', async () => {
    await responder([RITA]);
    await ate(() => expect(texto()).toContain('Rita'));

    TestBed.inject(NotificacoesService).pedirCandidatosDeNovo();
    await responder([{ ...RITA, id: 'c2', nome: 'Caio' }, RITA]);
    await ate(() => expect(texto()).toMatch(/Caio.*Rita/));
  });

  it('avisa quando ainda não há candidato', async () => {
    await responder([]);
    await ate(() => expect(texto()).toContain('Ninguém demonstrou interesse'));
  });

  it('mostra a falha e permite tentar de novo', async () => {
    await ate(() => api.expectOne(CANDIDATOS).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));

    tela().querySelector('button')!.click();
    await responder([RITA]);
    await ate(() => expect(texto()).toContain('Rita'));
  });
});
