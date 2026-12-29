import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { abreviar, Contador } from '../../comum/contador/contador';
import { lerErro } from '../../comum/erro-api';
import { formatarQuando } from '../../comum/formato';
import { Retrato } from '../../comum/retrato';
import { ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { NotificacoesService } from '../notificacoes.service';

/** Sino do cabeçalho, com a quantidade de não lidas e a lista das mais recentes. */
@Component({
  selector: 'app-botao-notificacoes',
  imports: [Contador, Retrato, RouterLink],
  templateUrl: './botao-notificacoes.html',
  styleUrl: './botao-notificacoes.scss',
  host: {
    '(document:click)': 'aoClicarNaPagina($event)',
    '(document:keydown.escape)': 'aoTeclarEsc()',
  },
})
export class BotaoNotificacoes {
  private readonly servico = inject(NotificacoesService);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly botao = viewChild.required<ElementRef<HTMLButtonElement>>('botao');

  protected readonly formatarQuando = formatarQuando;
  protected readonly rotulosDeTipo = ROTULOS_DE_TIPO;

  protected readonly naoLidas = this.servico.naoLidas;
  /** "3 não lidas", ou vazio sem nenhuma. */
  protected readonly quantidade = computed(() => {
    const quantas = this.naoLidas();
    return quantas ? `${abreviar(quantas)} ${quantas === 1 ? 'não lida' : 'não lidas'}` : '';
  });
  protected readonly rotulo = computed(() =>
    this.quantidade() ? `Notificações (${this.quantidade()})` : 'Notificações',
  );

  protected readonly aberta = signal(false);
  /** Busca de novo a cada vez que a lista é aberta. */
  protected readonly consulta = rxResource({
    params: () => this.aberta() || undefined,
    stream: () => this.servico.listar(),
  });
  protected readonly erro = computed(() => {
    const erro = this.consulta.error();
    return erro ? lerErro(erro).mensagem : '';
  });

  protected escolher({ ctrlKey, metaKey, shiftKey, altKey }: MouseEvent): void {
    // Com uma destas teclas, o navegador abre o link em outro lugar, e esta aba fica como está.
    if (ctrlKey || metaKey || shiftKey || altKey) return;
    this.aberta.set(false);
  }

  protected aoClicarNaPagina({ target }: Event): void {
    if (!this.elemento.nativeElement.contains(target as Node)) this.aberta.set(false);
  }

  protected aoTeclarEsc(): void {
    if (!this.aberta()) return;
    this.aberta.set(false);
    this.botao().nativeElement.focus();
  }
}
