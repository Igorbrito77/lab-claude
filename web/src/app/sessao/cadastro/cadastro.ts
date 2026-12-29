import { Component, computed, inject, input, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
  TreeValidationResult,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { email, errosDaApi, OBRIGATORIO, telefone, textoObrigatorio } from '../../comum/regras';
import { abrirNoTopo } from '../abrir-no-topo';
import { CONTA_CRIADA } from '../conta-criada';
import { SessaoService } from '../sessao.service';
import { eDeConversa, lerVoltar } from '../voltar';

/** Conta nova, para anunciar ou para conversar. Quem termina já sai daqui logado. */
@Component({
  selector: 'app-cadastro',
  imports: [Campo, FormField, FormRoot, RouterLink],
  templateUrl: './cadastro.html',
  styleUrl: '../acesso.scss',
})
export class Cadastro {
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  /** A conversa que pediu o login, ou o imóvel de onde a pessoa saiu. Vem do endereço da página. */
  readonly voltar = input(null, { transform: lerVoltar });
  protected readonly paraConversar = computed(() => eDeConversa(this.voltar()));

  protected readonly erro = signal('');
  /** O e-mail já tem conta, que pode ser da própria pessoa. */
  protected readonly jaTemConta = signal(false);
  private readonly dados = signal({
    nome: '',
    email: '',
    telefone: '',
    senha: '',
    confirmacao: '',
  });
  protected readonly formulario = form(
    this.dados,
    (conta) => {
      textoObrigatorio(conta.nome, 120);
      email(conta.email);
      telefone(conta.telefone);
      // A senha não é aparada: espaço faz parte dela.
      required(conta.senha, OBRIGATORIO);
      minLength(conta.senha, 8, { message: 'Use ao menos 8 caracteres' });
      maxLength(conta.senha, 200, { message: 'Use até 200 caracteres' });
      required(conta.confirmacao, OBRIGATORIO);
      validate(conta.confirmacao, ({ value, valueOf }) =>
        value() && value() !== valueOf(conta.senha)
          ? { kind: 'diferente', message: 'As senhas não são iguais' }
          : undefined,
      );
    },
    {
      submission: {
        action: () => this.cadastrar(),
        onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  constructor() {
    abrirNoTopo();
  }

  private async cadastrar(): Promise<TreeValidationResult> {
    this.erro.set('');
    this.jaTemConta.set(false);
    const { nome, email, telefone, senha } = this.dados();
    try {
      await this.sessao.cadastrar({
        nome: nome.trim(),
        email: email.trim(),
        telefone: telefone.trim() || null,
        senha,
      });
    } catch (erro) {
      const { codigo, mensagem, campos } = lerErro(erro);
      if (codigo === 'EMAIL_JA_CADASTRADO') this.jaTemConta.set(true);
      else this.erro.set(mensagem);
      return errosDaApi(campos, this.formulario, this.dados());
    }
    const voltar = this.voltar();
    if (voltar) await this.router.navigateByUrl(voltar, { replaceUrl: true });
    // `info` não fica no histórico: o aviso some ao recarregar e ao voltar.
    else await this.router.navigateByUrl('/meu-perfil', { info: CONTA_CRIADA });
    return undefined;
  }
}
