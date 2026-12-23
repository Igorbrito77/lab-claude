import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Campo } from '../../comum/campo';
import { lerErro } from '../../comum/erro-api';
import { ROTULOS_DE_TIPO, UFS } from '../imovel.model';
import { ImoveisService } from '../imoveis.service';
import {
  DadosFormulario,
  FORMULARIO_VAZIO,
  paraDados,
  paraFormulario,
  regrasDoFormulario,
} from './dados-formulario';

/** Cadastro (sem id) e edição (com o id da rota). */
@Component({
  selector: 'app-formulario-imovel',
  imports: [Campo, FormField, FormRoot, RouterLink],
  templateUrl: './formulario-imovel.html',
  styleUrl: './formulario-imovel.scss',
})
export class FormularioImovel {
  private readonly servico = inject(ImoveisService);
  private readonly router = inject(Router);

  /** Parâmetro da rota. */
  readonly id = input<string>();

  protected readonly tipos = Object.entries(ROTULOS_DE_TIPO);
  protected readonly ufs = UFS;

  protected readonly imovel = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.servico.buscar(params),
  });
  protected readonly erroAoAbrir = computed(() => {
    const erro = this.imovel.error();
    return erro ? lerErro(erro).mensagem : '';
  });
  protected readonly inativo = computed(() => this.imovel.hasValue() && !this.imovel.value().ativo);

  protected readonly erroAoSalvar = signal('');
  private readonly dados = linkedSignal<DadosFormulario>(() =>
    this.imovel.hasValue() ? paraFormulario(this.imovel.value()) : FORMULARIO_VAZIO,
  );
  protected readonly formulario = form(this.dados, regrasDoFormulario, {
    submission: {
      action: () => this.salvar(),
      onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
    },
  });

  private async salvar(): Promise<TreeValidationResult> {
    this.erroAoSalvar.set('');
    const id = this.id();
    const dados = paraDados(this.dados());
    try {
      await firstValueFrom(id ? this.servico.editar(id, dados) : this.servico.cadastrar(dados));
    } catch (erro) {
      const { mensagem, campos } = lerErro(erro);
      this.erroAoSalvar.set(mensagem);
      return campos
        .filter(({ campo }) => campo in FORMULARIO_VAZIO)
        .map(({ campo, mensagem: message }) => ({
          kind: 'api',
          message,
          fieldTree: this.formulario[campo as keyof DadosFormulario],
        }));
    }
    await this.router.navigateByUrl('/imoveis');
    return undefined;
  }
}
