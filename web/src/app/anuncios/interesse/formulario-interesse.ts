import { afterNextRender, Component, ElementRef, inject, input, signal } from '@angular/core';
import {
  FieldTree,
  form,
  FormField,
  FormRoot,
  maxLength,
  required,
  TreeValidationResult,
  validate,
} from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { AnunciosService } from '../anuncios.service';
import { InteressesEnviados } from '../interesses-enviados';

const OBRIGATORIO = { message: 'Campo obrigatório' };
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
      for (const campo of [interesse.nome, interesse.telefone, interesse.email]) {
        required(campo, OBRIGATORIO);
        validate(campo, ({ value }) =>
          value() && !value().trim() ? { kind: 'vazio', ...OBRIGATORIO } : undefined,
        );
      }
      maxLength(interesse.nome, 120, { message: 'Use até 120 caracteres' });
      maxLength(interesse.email, 254, { message: 'Use até 254 caracteres' });
      maxLength(interesse.mensagem, 1000, { message: 'Use até 1000 caracteres' });
      validate(interesse.telefone, ({ value }) =>
        !value().trim() || /^\d{10,11}$/.test(value().replace(/[\s()-]/g, ''))
          ? undefined
          : { kind: 'formato', message: 'Informe o telefone com DDD, como (31) 99999-0000' },
      );
      validate(interesse.email, ({ value }) =>
        !value().trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value().trim())
          ? undefined
          : { kind: 'formato', message: 'Informe um e-mail válido' },
      );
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
      return campos
        .filter(({ campo }) => campo in VAZIO)
        .map(({ campo, mensagem: message }) => ({
          kind: 'api',
          message,
          fieldTree: this.formulario[campo as keyof typeof VAZIO] as FieldTree<string>,
        }));
    }
    this.enviados.incluir(this.imovelId());
    this.enviado.set(true);
    return undefined;
  }
}
