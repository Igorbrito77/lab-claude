import { afterNextRender, DOCUMENT, inject } from '@angular/core';

/** Sem isto, a tela herda a rolagem da anterior: vindo do meio de um imóvel, o título fica fora da vista. */
export function abrirNoTopo(): void {
  const { documentElement } = inject(DOCUMENT);
  afterNextRender(() => {
    documentElement.scrollTop = 0;
  });
}
