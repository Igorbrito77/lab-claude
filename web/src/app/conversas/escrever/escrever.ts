import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { lerErro } from '../../comum/erro-api';

/** O mesmo limite da API, em `api/src/conversa/mensagem.entity.ts`. */
const TAMANHO_MAXIMO = 1000;

/**
 * Campo e botão de enviar. Não usa `app-campo`, que acusaria o campo vazio só por a pessoa ter saído dele:
 * aqui o motivo aparece quando ela tenta enviar.
 */
@Component({
  selector: 'app-escrever',
  templateUrl: './escrever.html',
  styleUrl: './escrever.scss',
})
export class Escrever {
  /** Nome de quem recebe. */
  readonly para = input.required<string>();
  /** Termina quando a mensagem foi gravada. Se falhar, o texto continua no campo. */
  readonly enviar = input.required<(texto: string) => Promise<unknown>>();
  /** A tela abriu para a pessoa escrever. */
  readonly focar = input(false);

  protected readonly texto = signal('');
  protected readonly enviando = signal(false);
  protected readonly erro = signal('');
  private readonly recusa = computed(() => {
    // Por caractere, como a API. Pelo `length`, um emoji contaria como dois.
    const tamanho = [...this.texto().trim()].length;
    if (!tamanho) return 'Escreva uma mensagem.';
    if (tamanho <= TAMANHO_MAXIMO) return '';
    return `Use até ${TAMANHO_MAXIMO} caracteres. Esta mensagem tem ${tamanho}.`;
  });

  private readonly campo = viewChild.required<ElementRef<HTMLTextAreaElement>>('campo');

  constructor() {
    afterNextRender(() => {
      if (this.focar()) this.campo().nativeElement.focus();
    });
  }

  protected digitar(texto: string): void {
    this.texto.set(texto);
    this.erro.set('');
  }

  /** Só o Enter sozinho chega aqui: Shift+Enter quebra a linha. */
  protected aoTeclarEnter(evento: Event): void {
    // Este Enter só confirma um acento ou uma sugestão do teclado. No Safari, quem diz isso é o 229.
    const { isComposing, keyCode } = evento as KeyboardEvent;
    if (isComposing || keyCode === 229) return;
    void this.mandar(evento);
  }

  protected async mandar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.enviando()) return;
    this.erro.set(this.recusa());
    if (!this.erro()) {
      this.enviando.set(true);
      try {
        await this.enviar()(this.texto().trim());
        this.texto.set('');
      } catch (erro) {
        const { mensagem, campos } = lerErro(erro);
        this.erro.set(campos[0]?.mensagem ?? mensagem);
      } finally {
        this.enviando.set(false);
      }
    }
    // O botão desabilitado durante o envio perde o foco.
    this.campo().nativeElement.focus();
  }
}
