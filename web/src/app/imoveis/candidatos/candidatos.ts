import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { lerErro } from '../../comum/erro-api';
import { formatarDataHora, formatarTelefone } from '../../comum/formato';
import { ImoveisService } from '../imoveis.service';

/** Quem demonstrou interesse em um imóvel do proprietário logado. */
@Component({
  selector: 'app-candidatos',
  imports: [RouterLink],
  templateUrl: './candidatos.html',
  styleUrl: './candidatos.scss',
})
export class Candidatos {
  private readonly servico = inject(ImoveisService);

  /** Parâmetro da rota. */
  readonly id = input.required<string>();

  protected readonly formatarDataHora = formatarDataHora;
  protected readonly formatarTelefone = formatarTelefone;

  protected readonly consulta = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.servico.listarCandidatos(params),
  });
  protected readonly erro = computed(() => {
    const erro = this.consulta.error();
    return erro ? lerErro(erro).mensagem : '';
  });
}
