import { Component, DestroyRef, ElementRef, inject, input, model, viewChild } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { Retrato } from '../../comum/retrato';
import {
  FORMATOS_DE_FOTO,
  FotoEscolhida,
  fotoNova,
} from '../../imoveis/formulario/fotos/foto-escolhida';

/** Escolha da foto do perfil. O envio acontece ao salvar o formulário. */
@Component({
  selector: 'app-foto-do-perfil',
  imports: [Retrato],
  templateUrl: './foto-do-perfil.html',
  styleUrl: './foto-do-perfil.scss',
})
export class FotoDoPerfil implements FormValueControl<FotoEscolhida | null> {
  readonly value = model<FotoEscolhida | null>(null);
  /** De quem é a foto. Sem ela, aparece a inicial. */
  readonly nome = input.required<string>();
  /** Por que o último arquivo não serviu, pela tela ou pela API. A foto de antes continua em `value`. */
  readonly recusa = model('');

  protected readonly formatos = FORMATOS_DE_FOTO.join(',');

  private readonly seletor = viewChild.required<ElementRef<HTMLInputElement>>('seletor');
  /** Miniaturas criadas aqui. O navegador só libera a memória delas quando pedimos. */
  private readonly criadas: string[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.criadas.forEach((url) => URL.revokeObjectURL(url)));
  }

  focus(opcoes?: FocusOptions): void {
    this.seletor().nativeElement.focus(opcoes);
  }

  protected escolher(evento: Event): void {
    const seletor = evento.target as HTMLInputElement;
    const arquivo = seletor.files?.[0];
    if (!arquivo) return;

    const foto = fotoNova(arquivo);
    this.criadas.push(foto.url);
    this.recusa.set(foto.erro);
    if (!foto.erro) this.value.set(foto);
    // Sem limpar, escolher de novo o mesmo arquivo não dispara o evento.
    seletor.value = '';
  }

  protected remover(): void {
    this.recusa.set('');
    this.value.set(null);
    // O botão some, e o foco se perderia com ele.
    this.focus();
  }
}
