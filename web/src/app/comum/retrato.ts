import { Component, computed, input } from '@angular/core';

/** Foto redonda de uma pessoa ou, sem foto, a inicial do nome. O tamanho vem de `--tamanho`. */
@Component({
  selector: 'app-retrato',
  template: `
    @if (url()) {
      <img [src]="url()" [alt]="'Foto de ' + nome()" />
    } @else {
      <span aria-hidden="true">{{ inicial() }}</span>
    }
  `,
  styles: `
    :host {
      flex: none;
      display: grid;
      width: var(--tamanho, 6rem);
      height: var(--tamanho, 6rem);
    }

    img,
    span {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      background: var(--principal-suave);
    }

    img {
      object-fit: cover;
    }

    span {
      display: grid;
      place-items: center;
      color: var(--principal);
      font-size: calc(var(--tamanho, 6rem) * 0.42);
      font-weight: 700;
      text-transform: uppercase;
    }
  `,
})
export class Retrato {
  readonly nome = input.required<string>();
  readonly url = input<string | null | undefined>();

  // Por caractere, e não por unidade do JavaScript, para não cortar um emoji ao meio.
  protected readonly inicial = computed(() => [...this.nome().trim()][0] ?? '');
}
