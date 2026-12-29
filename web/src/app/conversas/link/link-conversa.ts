import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Com } from '../conversas.query';

/** Ícone que abre a conversa com alguém, para ficar ao lado dos outros contatos da pessoa. */
@Component({
  selector: 'app-link-conversa',
  imports: [RouterLink],
  templateUrl: './link-conversa.html',
  styleUrl: './link-conversa.scss',
})
export class LinkConversa {
  readonly com = input.required<Com>();
  /** Do imóvel que o proprietário anuncia ou do pedido do candidato. */
  readonly id = input.required<string>();
  readonly nome = input.required<string>();

  protected readonly destino = computed(() => [
    this.com() === 'proprietario' ? '/imoveis' : '/candidatos',
    this.id(),
    'conversa',
  ]);
  protected readonly rotulo = computed(() => `Conversar com ${this.nome()}`);
}
