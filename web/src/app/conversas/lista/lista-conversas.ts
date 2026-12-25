import { Component, computed, DOCUMENT, ElementRef, inject, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, concatWith, EMPTY, exhaustMap, filter, Observable } from 'rxjs';
import { aCada } from '../../comum/a-cada';
import { abreviar } from '../../comum/contador/contador';
import { FiltrosDaUrl } from '../../comum/filtros/filtros-da-url';
import { formatarDataHora } from '../../comum/formato';
import { nomearImovel } from '../../comum/imovel';
import { levarAte } from '../../comum/levar-ate';
import { manterEnquantoCarrega } from '../../comum/manter-enquanto-carrega';
import { descreverPosicao, Pagina } from '../../comum/paginacao/pagina';
import { Paginacao } from '../../comum/paginacao/paginacao';
import { Retrato } from '../../comum/retrato';
import { SessaoService } from '../../sessao/sessao.service';
import { Conversa } from '../conversas.query';
import { ConversasService } from '../conversas.service';

/** O do ícone do cabeçalho, que tem o mesmo prazo (RN23 da spec 009). */
const INTERVALO_EM_MS = 5000;

/**
 * As conversas da pessoa logada, sobre os imóveis dela e sobre os dos outros. Enquanto estiver à vista, a
 * página aberta é buscada de novo. O número de não lidas do cabeçalho não serve de aviso: ele não muda se uma
 * for lida e outra chegar, nem se a pessoa responder por outro aparelho.
 */
@Component({
  selector: 'app-lista-conversas',
  imports: [Paginacao, Retrato, RouterLink],
  providers: [FiltrosDaUrl],
  templateUrl: './lista-conversas.html',
  styleUrl: './lista-conversas.scss',
})
export class ListaConversas {
  private readonly servico = inject(ConversasService);
  private readonly sessao = inject(SessaoService);
  private readonly documento = inject(DOCUMENT);
  /** Daqui, só a página: esta lista não tem filtros. */
  private readonly url = inject(FiltrosDaUrl);

  protected readonly abreviar = abreviar;
  protected readonly formatarDataHora = formatarDataHora;
  protected readonly nomearImovel = nomearImovel;

  protected readonly consulta = rxResource({
    params: () => this.url.pagina(),
    stream: ({ params }) => this.servico.listar(params).pipe(concatWith(this.acompanhar(params))),
  });
  protected readonly lista = manterEnquantoCarrega(this.consulta);
  /** Outra página está a caminho. A atualização da mesma não aparece. */
  protected readonly mudandoDePagina = computed(
    () => this.consulta.isLoading() && this.lista()?.pagina !== this.url.pagina(),
  );
  protected readonly quantidade = computed(() => {
    const lista = this.lista();
    if (!lista?.total) return '';
    const { total } = lista;
    return (total === 1 ? '1 conversa' : `${total} conversas`) + descreverPosicao(lista);
  });

  private readonly textoDaQuantidade =
    viewChild.required<ElementRef<HTMLElement>>('textoDaQuantidade');
  private readonly painel = viewChild.required<ElementRef<HTMLElement>>('painel');

  constructor() {
    this.url.seguir(this.consulta);
  }

  protected mudarPagina(pagina: number): void {
    this.url.irPara(pagina);
    levarAte(this.textoDaQuantidade().nativeElement);
  }

  protected tentarDeNovo(): void {
    this.consulta.reload();
    // O botão some. Sem isto, quem usa teclado perde o foco.
    this.painel().nativeElement.focus();
  }

  /** Uma consulta por vez. Se falhar, a lista na tela continua valendo. Sem login, não há o que pedir. */
  private acompanhar(pagina: number): Observable<Pagina<Conversa>> {
    return aCada(INTERVALO_EM_MS, this.documento, INTERVALO_EM_MS).pipe(
      filter(() => !!this.sessao.proprietario()),
      exhaustMap(() => this.servico.verificarLista(pagina).pipe(catchError(() => EMPTY))),
    );
  }
}
