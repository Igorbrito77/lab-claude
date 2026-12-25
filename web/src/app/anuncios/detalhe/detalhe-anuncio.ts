import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { lerErro } from '../../comum/erro-api';
import { formatarDecimal, formatarReais } from '../../comum/formato';
import { descreverFoto } from '../../comum/imovel';
import { Mapa } from '../../comum/mapa/mapa';
import { ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { AnunciosService } from '../anuncios.service';
import { Galeria } from '../galeria/galeria';
import { FormularioInteresse } from '../interesse/formulario-interesse';
import { SecaoProprietario } from '../proprietario/secao-proprietario';
import { InteressesEnviados } from '../interesses-enviados';

/** Tela pública de um imóvel. */
@Component({
  selector: 'app-detalhe-anuncio',
  imports: [FormularioInteresse, Galeria, Mapa, RouterLink, SecaoProprietario],
  templateUrl: './detalhe-anuncio.html',
  styleUrl: './detalhe-anuncio.scss',
})
export class DetalheAnuncio {
  private readonly servico = inject(AnunciosService);
  protected readonly enviados = inject(InteressesEnviados);

  /** Parâmetro da rota. */
  readonly id = input.required<string>();

  protected readonly rotulos = ROTULOS_DE_TIPO;
  protected readonly descreverFoto = descreverFoto;
  protected readonly formatarDecimal = formatarDecimal;
  protected readonly formatarReais = formatarReais;

  protected readonly anuncio = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.servico.buscar(params),
  });
  protected readonly indisponivel = computed(
    () => lerErro(this.anuncio.error()).codigo === 'IMOVEL_INDISPONIVEL',
  );
  /** O formulário de interesse está aberto. */
  protected readonly alugando = linkedSignal({ source: this.id, computation: () => false });
}
