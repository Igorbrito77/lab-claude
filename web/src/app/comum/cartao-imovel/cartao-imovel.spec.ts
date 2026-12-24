import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FOTO, IMOVEL } from '../../imoveis/imovel.exemplo';
import { Anuncio } from '../../imoveis/imovel.model';
import { CartaoImovel } from './cartao-imovel';

describe('CartaoImovel', () => {
  async function mostrar(imovel: Anuncio): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [CartaoImovel],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(CartaoImovel);
    fixture.componentRef.setInput('imovel', imovel);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('CA13: a capa é a primeira foto e leva à tela do imóvel', async () => {
    const tela = await mostrar({
      ...IMOVEL,
      fotos: [FOTO, { ...FOTO, id: 'f2', url: '/fotos/f2' }],
    });

    expect([...tela.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      '/fotos/f1',
    ]);
    expect(tela.querySelector('a')!.getAttribute('href')).toBe('/imoveis/a1');
    expect(tela.querySelector('img')!.alt).toBe('Apartamento em Centro, São Paulo/SP');
  });

  it('CA15: imóvel sem foto aparece com a imagem padrão', async () => {
    const tela = await mostrar({ ...IMOVEL, fotos: [] });

    expect(tela.querySelector('img')!.getAttribute('src')).toBe('/sem-foto.svg');
  });

  it('RN16: omite quartos e área não informados', async () => {
    const tela = await mostrar({ ...IMOVEL, quartos: null, areaM2: null });
    const texto = tela.textContent!;

    expect(texto).not.toContain('quarto');
    expect(texto).not.toContain('m²');
    expect(texto).toContain('por mês');
  });
});
