import { Component, inject, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CartaoImovel } from '../../comum/cartao-imovel/cartao-imovel';
import { FiltrosDaUrl } from '../../comum/filtros/filtros-da-url';
import { FiltrosImoveis } from '../../comum/filtros/filtros-imoveis';
import { manterEnquantoCarrega } from '../../comum/manter-enquanto-carrega';
import { Paginacao } from '../../comum/paginacao/paginacao';
import { SessaoService } from '../../sessao/sessao.service';
import { AnunciosService } from '../anuncios.service';

/** Listagem pública: imóveis ativos de todos os proprietários. */
@Component({
  selector: 'app-lista-anuncios',
  imports: [CartaoImovel, FiltrosImoveis, Paginacao, RouterLink],
  providers: [FiltrosDaUrl],
  templateUrl: './lista-anuncios.html',
})
export class ListaAnuncios {
  private readonly servico = inject(AnunciosService);

  protected readonly proprietario = inject(SessaoService).proprietario;
  protected readonly url = inject(FiltrosDaUrl);

  protected readonly anuncios = rxResource({
    params: () => ({ filtros: this.url.filtros(), pagina: this.url.pagina() }),
    stream: ({ params }) => this.servico.listar(params.filtros, params.pagina),
  });
  protected readonly exibidos = manterEnquantoCarrega(this.anuncios);
  protected readonly municipios = rxResource({
    stream: () => this.servico.listarMunicipios(),
  });

  private readonly filtros = viewChild.required(FiltrosImoveis);

  constructor() {
    this.url.seguir(this.anuncios);
  }

  protected mudarPagina(pagina: number): void {
    this.url.irPara(pagina);
    this.filtros().irParaOComeco();
  }
}
