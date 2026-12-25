import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { lerErro } from '../../comum/erro-api';
import { formatarDataHora } from '../../comum/formato';
import { ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { NotificacoesService } from '../notificacoes.service';

/** Sino do cabeçalho, com a quantidade de não lidas e a lista das mais recentes. */
@Component({
  selector: 'app-botao-notificacoes',
  imports: [RouterLink],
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

  protected readonly formatarDataHora = formatarDataHora;
  protected readonly rotulosDeTipo = ROTULOS_DE_TIPO;

  /** Vazio quando não há nenhuma. */
  protected readonly contador = computed(() => {
    const quantas = this.servico.naoLidas();
    if (!quantas) return '';
    return quantas > 99 ? '99+' : String(quantas);
  });
  protected readonly rotulo = computed(() => {
    const contador = this.contador();
    if (!contador) return 'Notificações';
    return `Notificações (${contador} ${contador === '1' ? 'não lida' : 'não lidas'})`;
  });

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
    // Com a tela de candidatos aberta, o link só muda o filtro dela, e a lista pode ser de antes da
    // notificação. Fora dela, ninguém escuta o pedido, e a tela já abre com a lista atual.
    this.servico.pedirCandidatosDeNovo();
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
