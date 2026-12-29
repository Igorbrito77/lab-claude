import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  inputBinding,
  outputBinding,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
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
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  protected readonly sessao = inject(SessaoService);

  private readonly vaga = viewChild.required('vaga', { read: ViewContainerRef });
  private readonly pessoa = viewChild<ElementRef<HTMLElement>>('pessoa');

  constructor() {
    void this.sessao.carregar();
    // O cabeçalho não sai junto com a tela: a janela ficaria aberta sobre a próxima, como o cadastro.
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.vaga().clear());
  }

  protected async entrar(): Promise<void> {
    // Fora do pacote inicial, que toda visita baixa.
    const { JanelaLogin } = await import('./sessao/janela-login/janela-login');
    this.vaga().clear();
    this.vaga().createComponent(JanelaLogin, {
      bindings: [
        inputBinding('aoEntrar', () => this.continuar),
        outputBinding('fechou', () => this.vaga().clear()),
      ],
    });
  }

  /** A pessoa continua na tela em que estava, que se atualiza com o login. */
  private readonly continuar = async (): Promise<void> => {
    this.vaga().clear();
    // O "Entrar" deu lugar ao nome. Sem isto, quem usa teclado perde o foco.
    afterNextRender(() => this.pessoa()?.nativeElement.focus(), { injector: this.injector });
    // A tela ainda mostra os dados de quem estava logado antes.
    if (this.sessao.mudouDeConta()) await this.router.navigateByUrl('/imoveis');
  };
}
