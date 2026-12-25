import { TestBed } from '@angular/core/testing';
import { numerosVisiveis } from './pagina';
import { Paginacao } from './paginacao';

describe('numerosVisiveis', () => {
  it.each<[number, number, (number | null)[]]>([
    [1, 2, [1, 2]],
    [2, 3, [1, 2, 3]],
    [1, 4, [1, 2, 3, 4]],
    [1, 5, [1, 2, null, 5]],
    [3, 5, [1, 2, 3, 4, 5]],
    [10, 20, [1, null, 9, 10, 11, null, 20]],
    [20, 20, [1, null, 19, 20]],
  ])('RN21: na página %i de %i', (pagina, paginas, esperados) => {
    expect(numerosVisiveis(pagina, paginas)).toEqual(esperados);
  });
});

describe('Paginacao', () => {
  function criar(pagina: number, paginas: number) {
    const fixture = TestBed.createComponent(Paginacao);
    fixture.componentRef.setInput('pagina', pagina);
    fixture.componentRef.setInput('paginas', paginas);
    const escolhidas: number[] = [];
    fixture.componentInstance.mudou.subscribe((escolhida) => escolhidas.push(escolhida));
    fixture.detectChanges();
    const botao = (rotulo: string) =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
        (b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === rotulo,
      )!;
    return { tela: fixture.nativeElement as HTMLElement, botao, escolhidas };
  }

  it('RN02: com uma página só, não mostra nada', () => {
    expect(criar(1, 1).tela.textContent!.trim()).toBe('');
  });

  it('RN02: avisa a página escolhida, menos a atual', () => {
    const { botao, escolhidas } = criar(2, 3);
    for (const rotulo of ['Anterior', 'Próxima', 'Página 1', 'Página 2']) botao(rotulo).click();

    expect(escolhidas).toEqual([1, 3, 1]);
  });

  it('RN02: destaca a atual e não passa das pontas', () => {
    const primeira = criar(1, 3);
    expect(primeira.tela.querySelectorAll('[aria-current=page]')).toHaveLength(1);
    expect(primeira.botao('Página 1').getAttribute('aria-current')).toBe('page');
    expect(primeira.botao('Anterior').disabled).toBe(true);
    expect(primeira.botao('Próxima').disabled).toBe(false);
    expect(criar(3, 3).botao('Próxima').disabled).toBe(true);
  });
});
