import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';
import { FORMATOS_DE_FOTO, FotoEscolhida, fotoNova, MAXIMO_DE_FOTOS } from './foto-escolhida';

/** Escolha das fotos, na ordem da galeria. O envio acontece ao salvar o formulário. */
@Component({
  selector: 'app-fotos-do-imovel',
  templateUrl: './fotos-do-imovel.html',
  styleUrl: './fotos-do-imovel.scss',
})
export class FotosDoImovel implements FormValueControl<FotoEscolhida[]> {
  readonly value = model<FotoEscolhida[]>([]);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touched = input(false);
  readonly touch = output<void>();

  protected readonly maximo = MAXIMO_DE_FOTOS;
  protected readonly formatos = FORMATOS_DE_FOTO.join(',');
  protected readonly erro = computed(() =>
    this.touched() ? (this.errors()[0]?.message ?? '') : '',
  );

  private readonly seletor = viewChild.required<ElementRef<HTMLInputElement>>('seletor');
  /** Miniaturas criadas aqui. O navegador só libera a memória delas quando pedimos. */
  private readonly criadas = new Set<string>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.criadas.forEach((url) => URL.revokeObjectURL(url)));
  }

  focus(opcoes?: FocusOptions): void {
    this.seletor().nativeElement.focus(opcoes);
  }

  protected incluir(evento: Event): void {
    const seletor = evento.target as HTMLInputElement;
    const novas = [...(seletor.files ?? [])].map(fotoNova);
    novas.forEach(({ url }) => this.criadas.add(url));
    this.value.update((fotos) => [...fotos, ...novas]);
    // Sem limpar, escolher de novo um arquivo que foi removido não dispara o evento.
    seletor.value = '';
    this.touch.emit();
  }

  protected remover(foto: FotoEscolhida): void {
    this.value.update((fotos) => fotos.filter((outra) => outra !== foto));
    if (this.criadas.delete(foto.url)) URL.revokeObjectURL(foto.url);
    this.touch.emit();
    this.focus();
  }
}
