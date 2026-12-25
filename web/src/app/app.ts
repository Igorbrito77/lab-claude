import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BotaoNotificacoes } from './notificacoes/botao/botao-notificacoes';
import { SessaoService } from './sessao/sessao.service';

@Component({
  selector: 'app-root',
  imports: [BotaoNotificacoes, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly sessao = inject(SessaoService);

  constructor() {
    void this.sessao.carregar();
  }
}
