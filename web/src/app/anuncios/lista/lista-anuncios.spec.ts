import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { ANUNCIO_ABERTO as EXEMPLO } from '../../imoveis/imovel.exemplo';
import { Proprietario } from '../../sessao/sessao.query';
import { SessaoService } from '../../sessao/sessao.service';
import { ANUNCIOS } from '../anuncios.query';
import { ListaAnuncios } from './lista-anuncios';

describe('ListaAnuncios', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<ListaAnuncios>;
  const proprietario = signal<Proprietario | null>(null);

  beforeEach(async () => {
    proprietario.set(null);
    await TestBed.configureTestingModule({
      imports: [ListaAnuncios, ApolloTestingModule],
      providers: [provideRouter([]), { provide: SessaoService, useValue: { proprietario } }],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    fixture = TestBed.createComponent(ListaAnuncios);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  it('CA17: mostra os anúncios na ordem da API, com os dados do cartão', async () => {
    expect(texto()).toContain('Carregando imóveis');
    await ate(() =>
      api.expectOne(ANUNCIOS).flushData({
        anuncios: [
          { ...EXEMPLO, id: 'b', bairro: 'Lapa' },
          { ...EXEMPLO, id: 'a', bairro: 'Centro' },
        ],
      }),
    );

    await ate(() => expect(texto()).toMatch(/Lapa.*Centro/));
    expect(texto()).toContain('Apartamento · São Paulo/SP');
    expect(texto()).toContain('2 quartos · 72,5 m²');
    expect(texto()).toContain('R$ 1.234,10 por mês');
    // RN17 da spec 004: rua e número só na tela do imóvel.
    expect(texto()).not.toContain('Rua São João');
  });

  it('CA03: só o proprietário logado vê "Cadastrar imóvel"', async () => {
    await ate(() => api.expectOne(ANUNCIOS).flushData({ anuncios: [] }));
    await ate(() => expect(texto()).toContain('Nenhum imóvel disponível'));
    expect(texto()).not.toContain('Cadastrar imóvel');

    proprietario.set({ id: 'p1', nome: 'Pancho' });
    fixture.detectChanges();
    expect(tela().querySelector('.topo a')!.getAttribute('href')).toBe('/meus-imoveis/novo');
  });

  it('permite tentar de novo quando a lista não carrega', async () => {
    await ate(() => api.expectOne(ANUNCIOS).networkError(new Error('sem conexão')));
    await ate(() => expect(texto()).toContain('Não foi possível carregar os imóveis.'));

    tela().querySelector('button')!.click();
    await ate(() => api.expectOne(ANUNCIOS).flushData({ anuncios: [EXEMPLO] }));
    await ate(() => expect(texto()).toContain('Centro'));
  });
});
