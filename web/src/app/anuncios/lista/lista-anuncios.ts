import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CartaoImovel } from '../../comum/cartao-imovel/cartao-imovel';
import { SessaoService } from '../../sessao/sessao.service';
import { AnunciosService } from '../anuncios.service';

/** Listagem pública: imóveis ativos de todos os proprietários. */
@Component({
  selector: 'app-lista-anuncios',
  imports: [CartaoImovel, RouterLink],
  templateUrl: './lista-anuncios.html',
})
export class ListaAnuncios {
  private readonly servico = inject(AnunciosService);

  protected readonly proprietario = inject(SessaoService).proprietario;
  protected readonly anuncios = rxResource({ stream: () => this.servico.listar() });
}
