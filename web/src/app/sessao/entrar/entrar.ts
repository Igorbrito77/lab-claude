import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { SessaoService } from '../sessao.service';

const OBRIGATORIO = { message: 'Campo obrigatório' };

@Component({
  selector: 'app-entrar',
  imports: [Campo, FormField, FormRoot, RouterLink],
  templateUrl: './entrar.html',
  styleUrl: './entrar.scss',
})
export class Entrar {
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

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
    await this.router.navigateByUrl('/meus-imoveis');
  }
}
