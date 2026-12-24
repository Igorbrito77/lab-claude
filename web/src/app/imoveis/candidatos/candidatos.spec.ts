import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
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
