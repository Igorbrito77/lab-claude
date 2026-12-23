import { TestBed } from '@angular/core/testing';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { Inicio } from './inicio';
import { SAUDE } from './saude.query';

describe('Inicio', () => {
  let api: ApolloTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inicio, ApolloTestingModule],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
  });

  afterEach(() => {
    try {
      api.verify();
    } finally {
      // Sem isto, um teste que falha aqui derruba os seguintes.
      TestBed.resetTestingModule();
    }
  });

  // O Apollo entrega a resposta de forma assíncrona, então espera a tela sair do "Verificando".
  async function renderizar(responder: () => void): Promise<string> {
    const fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
    const status = (fixture.nativeElement as HTMLElement).querySelector('[role=status]')!;
    expect(status.textContent).toContain('Verificando os serviços');

    responder();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(status.textContent).not.toContain('Verificando os serviços');
    });
    return status.textContent!;
  }

  it('informa que API e banco estão no ar', async () => {
    const texto = await renderizar(() =>
      api.expectOne(SAUDE).flushData({ saude: { api: true, banco: true } }),
    );
    expect(texto).toContain('API e banco de dados no ar.');
  });

  it('informa quando só o banco está fora', async () => {
    const texto = await renderizar(() =>
      api.expectOne(SAUDE).flushData({ saude: { api: true, banco: false } }),
    );
    expect(texto).toContain('o banco de dados está fora do ar');
  });

  it('informa quando a API não responde', async () => {
    const texto = await renderizar(() =>
      api.expectOne(SAUDE).networkError(new Error('sem conexão')),
    );
    expect(texto).toContain('Não foi possível falar com a API.');
  });
});
