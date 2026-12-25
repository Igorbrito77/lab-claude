import { Component, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { OBRIGATORIO } from '../../comum/regras';
import { SessaoService } from '../sessao.service';
import { lerVoltar } from '../voltar';

@Component({
  selector: 'app-entrar',
  imports: [Campo, FormField, FormRoot, RouterLink],
  templateUrl: './entrar.html',
  styleUrl: '../acesso.scss',
})
export class Entrar {
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  /** A conversa que pediu o login, vinda do endereço da página. */
  readonly voltar = input(null, { transform: lerVoltar });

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
    const voltar = this.voltar();
    // A conversa ocupa o lugar do login no histórico: "voltar" sai dela para o imóvel.
    if (voltar) await this.router.navigateByUrl(voltar, { replaceUrl: true });
    else await this.router.navigateByUrl('/meus-imoveis');
  }
}
