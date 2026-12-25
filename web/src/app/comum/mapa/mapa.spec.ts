import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GoogleMaps } from './google-maps';
import { GoogleMapsFalso, PAULISTA_1000, RESULTADOS } from './google.exemplo';
import { EnderecoDoMapa, Resultado } from './localizacao.service';
import { Mapa } from './mapa';

describe('Mapa', () => {
  let google: GoogleMapsFalso;
  let http: HttpTestingController;
  let fixture: ComponentFixture<Mapa>;

  beforeEach(() => {
    google = new GoogleMapsFalso();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleMaps, useValue: google },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Mapa);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent!.trim();
  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });
  const mudarPara = (endereco: EnderecoDoMapa | undefined) => {
    fixture.componentRef.setInput('endereco', endereco);
    fixture.detectChanges();
  };
  const responder = (resultado: Resultado | null) =>
    http.expectOne(() => true).flush(resultado ? { results: [resultado] } : {});

  const RUA = {
    ...PAULISTA_1000,
    logradouro: 'Rua Barata Ribeiro',
    cidade: 'Rio de Janeiro',
    uf: 'RJ',
  };
  const NA_PAULISTA = { lat: -23.5646946, lng: -46.6517849 };

  it('RN10: sem endereço, pede para preencher e não chama o Google', () => {
    mudarPara(undefined);

    expect(texto()).toBe('Preencha o endereço para ver o mapa');
    http.expectNone(() => true);
  });

  it('CA16: marca o endereço achado', async () => {
    mudarPara(PAULISTA_1000);
    expect(texto()).toBe('Carregando mapa...');
    responder(RESULTADOS.paulista1000);

    await ate(() => expect(google.marcador()).toEqual(NA_PAULISTA));
    expect(google.mapas[0].centro).toEqual(NA_PAULISTA);
    expect(texto()).toBe('');
  });

  it('CA13: achado em parte enquadra a área, sem marcador, no mesmo mapa', async () => {
    mudarPara(PAULISTA_1000);
    responder(RESULTADOS.paulista1000);
    await ate(() => expect(google.marcador()).not.toBeNull());

    mudarPara(RUA);
    // O mapa anterior continua na tela enquanto o novo endereço é procurado.
    expect(texto()).toBe('');
    responder(RESULTADOS.barataRibeiro);

    await ate(() => expect(texto()).toBe('Localização aproximada'));
    expect(google.marcador()).toBeNull();
    expect(google.mapas).toHaveLength(1);
    expect(google.mapas[0].area!.south).toBeCloseTo(-22.9775);
  });

  it('CA13: fora da cidade informada, avisa que não achou e o mapa anterior some', async () => {
    mudarPara(PAULISTA_1000);
    responder(RESULTADOS.paulista1000);
    await ate(() => expect(google.marcador()).not.toBeNull());

    mudarPara({ ...PAULISTA_1000, cidade: 'Campinas' });
    responder(RESULTADOS.paulista1000);

    await ate(() => expect(texto()).toBe('Endereço não encontrado no mapa'));
    expect(fixture.nativeElement.querySelector('.quadro.escondido')).not.toBeNull();
  });

  describe('CA18: mapa indisponível', () => {
    const INDISPONIVEL = 'Mapa indisponível no momento';

    it('sem chave, ou com a chave recusada depois de aberto', async () => {
      google.disponivel.set(false);
      mudarPara(PAULISTA_1000);
      expect(texto()).toBe(INDISPONIVEL);
      http.expectNone(() => true);

      google.disponivel.set(true);
      fixture.detectChanges();
      responder(RESULTADOS.paulista1000);
      await ate(() => expect(google.mapas).toHaveLength(1));
      google.disponivel.set(false);
      fixture.detectChanges();
      expect(texto()).toBe(INDISPONIVEL);
    });

    it('erro na busca do endereço não gasta mapa, e o próximo endereço tenta de novo', async () => {
      mudarPara(PAULISTA_1000);
      http
        .expectOne(() => true)
        .flush({ error: { code: 429 } }, { status: 429, statusText: 'Too Many Requests' });
      await ate(() => expect(texto()).toBe(INDISPONIVEL));
      expect(google.mapas).toHaveLength(0);

      mudarPara(RUA);
      responder(RESULTADOS.barataRibeiro);
      await ate(() => expect(texto()).toBe('Localização aproximada'));
    });

    it('script que não carrega', async () => {
      google.falha = new Error('sem internet');
      mudarPara(PAULISTA_1000);
      responder(RESULTADOS.paulista1000);

      await ate(() => expect(texto()).toBe(INDISPONIVEL));
    });

    it('mapa que não desenha em 10 segundos, mas volta se desenhar depois', async () => {
      vi.useFakeTimers();
      mudarPara(PAULISTA_1000);
      responder(RESULTADOS.paulista1000);
      await ate(() => expect(google.mapas).toHaveLength(1));

      await vi.advanceTimersByTimeAsync(10_000);
      fixture.detectChanges();
      expect(texto()).toBe(INDISPONIVEL);

      google.mapas[0].desenhar();
      fixture.detectChanges();
      expect(texto()).toBe('');
    });
  });
});
