import { Component, input } from '@angular/core';
import { Retrato } from '../../comum/retrato';
import { Participante } from '../conversas.query';

/** Abertura da tela de uma conversa: quem está do outro lado. */
@Component({
  selector: 'app-pessoa-da-conversa',
  imports: [Retrato],
  templateUrl: './pessoa-da-conversa.html',
  styleUrl: './pessoa-da-conversa.scss',
})
export class PessoaDaConversa {
  readonly pessoa = input.required<Participante>();
}
