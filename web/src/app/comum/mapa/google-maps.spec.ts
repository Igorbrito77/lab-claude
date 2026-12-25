import { TestBed } from '@angular/core/testing';
import { CHAVE_DO_MAPA, GoogleMaps, JanelaComGoogle } from './google-maps';

describe('GoogleMaps', () => {
  const janela = window as unknown as JanelaComGoogle;
  const scripts = () => [
    ...document.querySelectorAll<HTMLScriptElement>('script[src^="https://maps.googleapis.com/"]'),
  ];
  const criar = (chave: string) => {
    TestBed.configureTestingModule({ providers: [{ provide: CHAVE_DO_MAPA, useValue: chave }] });
    return TestBed.inject(GoogleMaps);
  };

  afterEach(() => {
    scripts().forEach((script) => script.remove());
    delete janela.google;
    delete janela.gm_authFailure;
    delete janela.aoCarregarGoogleMaps;
  });

  it('CA18: sem chave, fica indisponível', () => {
    expect(criar('').disponivel()).toBe(false);
  });

  it('carrega o script uma vez só, com a chave', async () => {
    const servico = criar('chave-de-teste');
    const pedidos = [servico.carregar(), servico.carregar()];

    expect(scripts()).toHaveLength(1);
    expect(new URL(scripts()[0].src).searchParams.get('key')).toBe('chave-de-teste');
    const Map = class {};
    const AdvancedMarkerElement = class {};
    janela.google = {
      maps: {
        importLibrary: async (nome) => (nome === 'maps' ? { Map } : { AdvancedMarkerElement }),
      },
    };
    janela.aoCarregarGoogleMaps!();

    for (const pedido of pedidos) {
      await expect(pedido).resolves.toEqual({ Map, AdvancedMarkerElement });
    }
  });

  it('CA18: script que não carrega é falha, e o próximo pedido tenta de novo', async () => {
    const servico = criar('chave-de-teste');
    const falha = expect(servico.carregar()).rejects.toThrow('não carregou');
    scripts()[0].dispatchEvent(new Event('error'));
    await falha;
    expect(scripts()).toHaveLength(0);

    void servico.carregar();
    expect(scripts()).toHaveLength(1);
  });

  it('CA18: fica indisponível quando o Google recusa a chave', () => {
    const servico = criar('chave-invalida');
    void servico.carregar();
    expect(servico.disponivel()).toBe(true);

    janela.gm_authFailure!();
    expect(servico.disponivel()).toBe(false);
  });
});
