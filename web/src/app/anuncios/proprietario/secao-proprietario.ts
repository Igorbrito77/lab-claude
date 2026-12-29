import { Component, computed, input } from '@angular/core';
import { formatarMesEAno, formatarTelefone } from '../../comum/formato';
import { Retrato } from '../../comum/retrato';
import { LinkConversa } from '../../conversas/link/link-conversa';
import { ProprietarioDoAnuncio } from '../../imoveis/imovel.model';

/** Quem anuncia o imóvel, no fim da tela dele. */
@Component({
  selector: 'app-secao-proprietario',
  imports: [LinkConversa, Retrato],
  templateUrl: './secao-proprietario.html',
  styleUrl: './secao-proprietario.scss',
})
export class SecaoProprietario {
  readonly proprietario = input.required<ProprietarioDoAnuncio>();
  /** Id do imóvel, que leva à conversa com quem o anuncia. Nulo é o próprio dono olhando. */
  readonly conversarPor = input.required<string | null>();

  protected readonly formatarTelefone = formatarTelefone;
  protected readonly desde = computed(() => formatarMesEAno(this.proprietario().anunciaDesde));
  protected readonly quantidade = computed(() => {
    const total = this.proprietario().imoveisAtivos;
    return total === 1 ? '1 imóvel anunciado' : `${total} imóveis anunciados`;
  });
}
