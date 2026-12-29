import { Component, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { OBRIGATORIO } from '../../comum/regras';
import { SessaoService } from '../sessao.service';

/** E-mail e senha. Quem o usa, na tela de login ou na janela, decide o que acontece depois. */
@Component({
  selector: 'app-formulario-login',
  imports: [Campo, FormField, FormRoot],
  templateUrl: './formulario-login.html',
  styleUrl: './formulario-login.scss',
})
export class FormularioLogin {
  private readonly sessao = inject(SessaoService);

  /** Chamado quando a pessoa já está logada. O botão continua em espera até ele terminar. */
  readonly aoEntrar = input.required<() => unknown>();

  protected readonly erro = signal('');
  private readonly dados = signal({ email: '', senha: '' });
  protected readonly formulario = form(
    this.dados,
    (credenciais) => {
      required(credenciais.email, OBRIGATORIO);
      required(credenciais.senha, OBRIGATORIO);
    },
    {
      submission: {
        action: () => this.entrar(),
        onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  private async entrar(): Promise<undefined> {
    this.erro.set('');
    try {
      await this.sessao.entrar(this.dados());
    } catch (erro) {
      this.erro.set(lerErro(erro).mensagem);
      return;
    }
    await this.aoEntrar()();
  }
}
