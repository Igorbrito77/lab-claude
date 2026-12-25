import { afterNextRender, Component, ElementRef, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, TreeValidationResult } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { email, errosDaApi, telefone, textoAte, textoObrigatorio } from '../../comum/regras';
import { AnunciosService } from '../anuncios.service';
import { InteressesEnviados } from '../interesses-enviados';

const VAZIO = { nome: '', telefone: '', email: '', mensagem: '' };

/** Dados que o visitante deixa para o proprietário entrar em contato. */
@Component({
  selector: 'app-formulario-interesse',
  imports: [Campo, FormField, FormRoot],
  templateUrl: './formulario-interesse.html',
  styleUrl: './formulario-interesse.scss',
})
export class FormularioInteresse {
  private readonly servico = inject(AnunciosService);
  private readonly enviados = inject(InteressesEnviados);

  readonly imovelId = input.required<string>();

  protected readonly enviado = signal(false);
  protected readonly erro = signal('');
  private readonly dados = signal(VAZIO);
  /** Antecipa as regras da API, que é quem garante. */
  protected readonly formulario = form(
    this.dados,
    (interesse) => {
      textoObrigatorio(interesse.nome, 120);
      textoObrigatorio(interesse.telefone);
      telefone(interesse.telefone);
      email(interesse.email);
      textoAte(interesse.mensagem, 1000);
    },
    {
      submission: {
        action: () => this.enviar(),
        onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // O botão "Alugar" some ao abrir o formulário. Sem isto, quem usa teclado perde o foco.
    afterNextRender(() => elemento.querySelector('input')?.focus());
  }

  private async enviar(): Promise<TreeValidationResult> {
    this.erro.set('');
    const { nome, telefone, email, mensagem } = this.dados();
    try {
      await firstValueFrom(
        this.servico.registrarInteresse(this.imovelId(), {
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim(),
          mensagem: mensagem.trim() || null,
        }),
      );
    } catch (erro) {
      const { codigo, mensagem: motivo, campos } = lerErro(erro);
      // Enviado antes, por outro navegador. O formulário fica aberto para corrigir o e-mail, se for o caso.
      if (codigo === 'INTERESSE_REPETIDO') this.enviados.incluir(this.imovelId());
      this.erro.set(motivo);
      return errosDaApi(campos, this.formulario, this.dados());
    }
    this.enviados.incluir(this.imovelId());
    this.enviado.set(true);
    return undefined;
  }
}
