import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormularioLogin } from '../formulario-login/formulario-login';
import { lerVoltar } from '../voltar';

/**
 * Login sem sair da tela em que a pessoa está. Abre assim que é criada, e quem a usa a retira nos dois
 * casos. O `<dialog>` do navegador já prende o foco, fecha com Esc e devolve o foco a quem a abriu.
 */
@Component({
  selector: 'app-janela-login',
  imports: [FormularioLogin, RouterLink],
  templateUrl: './janela-login.html',
  styleUrl: './janela-login.scss',
})
export class JanelaLogin {
  /** Chamado quando a pessoa já está logada. */
  readonly aoEntrar = input.required<() => unknown>();
  /** A conversa que pediu o login. Sem ela, a pessoa continua na tela em que está. */
  readonly conversa = input<string>();
  /** A pessoa desistiu. */
  readonly fechou = output<void>();

  private readonly telaAtual = inject(Router).url.split(/[?#]/)[0];
  /** Para onde vai quem ainda precisa criar a conta, depois de criá-la. */
  protected readonly voltar = computed(() => lerVoltar(this.conversa() ?? this.telaAtual));

  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');

  constructor() {
    afterNextRender(() => {
      const janela = this.janela().nativeElement;
      janela.showModal();
      // O navegador focaria o "Fechar", que vem antes.
      janela.querySelector('input')?.focus();
    });
  }

  protected fechar(): void {
    this.janela().nativeElement.close();
  }

  /** O fundo é parte do próprio `<dialog>`. Ao soltar o botão, seria também quem só selecionava um texto. */
  protected aoPressionar({ target }: Event): void {
    if (target === this.janela().nativeElement) this.fechar();
  }
}
