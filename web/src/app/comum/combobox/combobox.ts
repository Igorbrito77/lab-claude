import {
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { normalizar } from '../texto';

let proximoId = 0;

/**
 * Campo de texto com lista filtrada, para usar com `[formField]`. O texto digitado vale como está:
 * exigir um nome da lista é regra do formulário.
 */
@Component({
  selector: 'app-combobox',
  templateUrl: './combobox.html',
  styleUrl: './combobox.scss',
})
export class Combobox implements FormValueControl<string> {
  readonly value = model('');
  readonly disabled = input(false);
  readonly touch = output<void>();

  /** Nome para o leitor de tela. Sem ele, o rótulo em volta leria a lista inteira. */
  readonly rotulo = input.required<string>();
  readonly opcoes = input<readonly string[]>([]);
  readonly dica = input('');

  protected readonly id = `combobox-${proximoId++}`;
  protected readonly aberto = signal(false);
  /** O que filtra a lista. Fica vazio ao abrir, para mostrar tudo mesmo com um valor escolhido. */
  private readonly filtro = signal('');
  protected readonly filtradas = computed(() => {
    const procurado = normalizar(this.filtro());
    return this.opcoes().filter((opcao) => normalizar(opcao).includes(procurado));
  });
  protected readonly visivel = computed(() => this.aberto() && this.filtradas().length > 0);
  /** Posição da opção marcada pelo teclado, ou -1. */
  protected readonly ativa = linkedSignal({ source: this.filtradas, computation: () => -1 });

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  focus(opcoes?: FocusOptions): void {
    this.campo().nativeElement.focus(opcoes);
  }

  protected abrir(): void {
    if (this.aberto()) return;
    this.filtro.set('');
    this.aberto.set(true);
  }

  protected digitar(evento: Event): void {
    const texto = (evento.target as HTMLInputElement).value;
    this.value.set(texto);
    this.filtro.set(texto);
    this.aberto.set(true);
  }

  protected escolher(opcao: string, evento?: Event): void {
    // O campo fica dentro de um <label>: sem isto, o clique voltaria para ele e reabriria a lista.
    evento?.preventDefault();
    this.value.set(opcao);
    this.aberto.set(false);
  }

  protected teclar(evento: KeyboardEvent): void {
    switch (evento.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        evento.preventDefault();
        this.mover(evento.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Enter':
        if (this.visivel() && this.ativa() >= 0) {
          evento.preventDefault();
          this.escolher(this.filtradas()[this.ativa()]);
        } else {
          this.fechar();
        }
        break;
      case 'Escape':
        this.aberto.set(false);
        break;
    }
  }

  protected sair(): void {
    this.fechar();
    this.touch.emit();
  }

  /** Quem digitou "nova iguacu" fica com "Nova Iguaçu", como está na lista. */
  private fechar(): void {
    this.aberto.set(false);
    const digitado = normalizar(this.value());
    const igual = this.opcoes().find((opcao) => normalizar(opcao) === digitado);
    if (igual) this.value.set(igual);
  }

  private mover(passo: 1 | -1): void {
    this.abrir();
    const total = this.filtradas().length;
    if (!total) return;
    const atual = this.ativa();
    // Do campo, a seta para cima vai à última opção.
    const nova = atual < 0 && passo < 0 ? total - 1 : (atual + passo + total) % total;
    this.ativa.set(nova);
    this.lista()?.nativeElement.children[nova]?.scrollIntoView?.({ block: 'nearest' });
  }
}
