import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Anuncio, ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { formatarReais } from '../formato';
import { descreverFoto, FOTO_PADRAO, resumirMedidas } from '../imovel';

/** Cartão das duas listagens. O conteúdo projetado aparece abaixo do valor. */
@Component({
  selector: 'app-cartao-imovel',
  imports: [RouterLink],
  templateUrl: './cartao-imovel.html',
  styleUrl: './cartao-imovel.scss',
})
export class CartaoImovel {
  readonly imovel = input.required<Anuncio>();
  /** O imóvel inativo não tem tela pública, então a foto dele não leva a lugar nenhum. */
  readonly comLink = input(true);
  /** Leva os filtros da lista no link, para a volta trazê-los de novo. */
  readonly manterFiltros = input(false);

  protected readonly tipo = computed(() => ROTULOS_DE_TIPO[this.imovel().tipo]);
  protected readonly capa = computed(() => this.imovel().fotos[0]?.url ?? FOTO_PADRAO);
  protected readonly descricaoDaCapa = computed(() => descreverFoto(this.imovel()));
  protected readonly medidas = computed(() => resumirMedidas(this.imovel()));
  protected readonly valor = computed(() => formatarReais(this.imovel().valorAluguel));
}
