import { Component, computed, input, output } from '@angular/core';
import { numerosVisiveis } from './pagina';

/** Controles de página de uma lista. Só avisa a escolhida: quem guarda a página e consulta é a tela. */
@Component({
  selector: 'app-paginacao',
  templateUrl: './paginacao.html',
  styleUrl: './paginacao.scss',
})
export class Paginacao {
  readonly pagina = input.required<number>();
  readonly paginas = input.required<number>();
  readonly mudou = output<number>();

  protected readonly numeros = computed(() => numerosVisiveis(this.pagina(), this.paginas()));

  protected escolher(pagina: number): void {
    if (pagina !== this.pagina()) this.mudou.emit(pagina);
  }
}
