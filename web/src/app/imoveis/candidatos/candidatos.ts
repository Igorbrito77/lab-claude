import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { lerErro } from '../../comum/erro-api';
import { formatarDataHora, formatarTelefone } from '../../comum/formato';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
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
  private readonly notificacoes = inject(NotificacoesService);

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

  constructor() {
    this.notificacoes.candidatosPedidos
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.consulta.reload());

    // Marca só quem está na tela: quem se candidatar depois da consulta continua não lido (RN09).
    effect(() => {
      if (!this.consulta.hasValue()) return;
      const ids = this.consulta
        .value()
        .candidatos.filter(({ lido }) => !lido)
        .map(({ id }) => id);
      if (ids.length) this.notificacoes.marcarComoLidas(ids);
    });
  }
}
