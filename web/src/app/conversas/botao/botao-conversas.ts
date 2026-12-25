import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { abreviar, Contador } from '../../comum/contador/contador';
import { ContagensService } from '../../contagens/contagens.service';

/** Ícone do cabeçalho que leva às conversas, com a quantidade de mensagens não lidas. */
@Component({
  selector: 'app-botao-conversas',
  imports: [Contador, RouterLink, RouterLinkActive],
  templateUrl: './botao-conversas.html',
  styleUrl: './botao-conversas.scss',
})
export class BotaoConversas {
  protected readonly naoLidas = inject(ContagensService).mensagens;
  protected readonly rotulo = computed(() => {
    const quantas = this.naoLidas();
    if (!quantas) return 'Conversas';
    const mensagens = quantas === 1 ? 'mensagem não lida' : 'mensagens não lidas';
    return `Conversas (${abreviar(quantas)} ${mensagens})`;
  });
}
