import { Component, computed, input } from '@angular/core';

/** "99+" acima de 99. */
export function abreviar(quantas: number): string {
  return quantas > 99 ? '99+' : String(quantas);
}

/**
 * Quantidade em vermelho no canto de um botão do cabeçalho, que precisa de `position: relative`. Some quando
 * não há nenhuma. O leitor de tela a ignora: ela vai também no nome do botão.
 */
@Component({
  selector: 'app-contador',
  template: `{{ texto() }}`,
  styleUrl: './contador.scss',
  host: { 'aria-hidden': 'true', '[hidden]': '!texto()' },
})
export class Contador {
  readonly quantas = input.required<number>();

  protected readonly texto = computed(() => (this.quantas() ? abreviar(this.quantas()) : ''));
}
