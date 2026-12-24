import { Component, computed, input, linkedSignal } from '@angular/core';
import { FOTO_PADRAO } from '../../comum/imovel';
import { Foto } from '../../imoveis/imovel.model';

/** Foto grande, com miniaturas para trocar. Sem foto, mostra a imagem padrão. */
@Component({
  selector: 'app-galeria',
  templateUrl: './galeria.html',
  styleUrl: './galeria.scss',
})
export class Galeria {
  readonly fotos = input.required<readonly Foto[]>();
  /** O que as fotos mostram, para o texto alternativo. */
  readonly descricao = input.required<string>();

  protected readonly posicao = linkedSignal({ source: this.fotos, computation: () => 0 });
  protected readonly atual = computed(() => this.fotos()[this.posicao()]?.url ?? FOTO_PADRAO);

  /** Depois da última vem a primeira. */
  protected mover(passo: 1 | -1): void {
    const total = this.fotos().length;
    this.posicao.update((posicao) => (posicao + passo + total) % total);
  }
}
