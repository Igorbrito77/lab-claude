import { Component, computed, input } from '@angular/core';
import { ReadonlyFieldTree } from '@angular/forms/signals';
import { paradoAoApertar } from './parado-ao-apertar';

/** Rótulo, controle e erro de um campo. O erro aparece depois que a pessoa passa pelo campo ou tenta salvar. */
@Component({
  selector: 'app-campo',
  template: `
    <label>
      <span class="rotulo">
        {{ rotulo() }}
        @if (!estado().required()) {
          <small>(opcional)</small>
        }
      </span>
      <ng-content />
      @if (erro()) {
        <small class="erro">{{ erro() }}</small>
      }
    </label>
  `,
  styleUrl: './campo.scss',
  host: { '[class.invalido]': '!!erro()' },
})
export class Campo {
  readonly rotulo = input.required<string>();
  readonly campo = input.required<ReadonlyFieldTree<unknown>>();

  protected readonly estado = computed(() => this.campo()());
  protected readonly erro = paradoAoApertar(() =>
    this.estado().touched() ? (this.estado().errors()[0]?.message ?? '') : '',
  );
}
