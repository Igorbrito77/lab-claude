import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FOTO_PADRAO, nomearImovel } from '../../comum/imovel';
import { Retrato } from '../../comum/retrato';
import { Assunto } from '../conversas.query';

/** Abertura da tela de uma conversa: a outra pessoa e o imóvel. */
@Component({
  selector: 'app-assunto-da-conversa',
  imports: [Retrato, RouterLink],
  templateUrl: './assunto-da-conversa.html',
  styleUrl: './assunto-da-conversa.scss',
})
export class AssuntoDaConversa {
  readonly assunto = input.required<Assunto>();

  protected readonly imovel = computed(() => this.assunto().imovel);
  protected readonly nomeDoImovel = computed(() => nomearImovel(this.imovel()));
  protected readonly capa = computed(() => this.imovel().capa?.url ?? FOTO_PADRAO);
}
