import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BotaoConversas } from './conversas/botao/botao-conversas';
import { BotaoNotificacoes } from './notificacoes/botao/botao-notificacoes';
import { Retrato } from './comum/retrato';
import { SessaoService } from './sessao/sessao.service';

@Component({
  selector: 'app-root',
  imports: [BotaoConversas, BotaoNotificacoes, Retrato, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly sessao = inject(SessaoService);

  constructor() {
    void this.sessao.carregar();
  }
}
