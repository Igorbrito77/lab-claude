import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { filter, pairwise } from 'rxjs';
import { lerErro } from '../../comum/erro-api';
import { formatarDecimal, formatarReais } from '../../comum/formato';
import { descreverFoto } from '../../comum/imovel';
import { Mapa } from '../../comum/mapa/mapa';
import { ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { JanelaLogin } from '../../sessao/janela-login/janela-login';
import { SessaoService } from '../../sessao/sessao.service';
import { AnunciosService } from '../anuncios.service';
import { Galeria } from '../galeria/galeria';
import { FormularioInteresse } from '../interesse/formulario-interesse';
import { SecaoProprietario } from '../proprietario/secao-proprietario';
import { InteressesEnviados } from '../interesses-enviados';

/** Tela pública de um imóvel. */
@Component({
  selector: 'app-detalhe-anuncio',
  imports: [FormularioInteresse, Galeria, JanelaLogin, Mapa, RouterLink, SecaoProprietario],
  templateUrl: './detalhe-anuncio.html',
  styleUrl: './detalhe-anuncio.scss',
})
export class DetalheAnuncio {
  private readonly servico = inject(AnunciosService);
  private readonly router = inject(Router);
  protected readonly enviados = inject(InteressesEnviados);
  protected readonly sessao = inject(SessaoService);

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

  /** A janela de login está aberta, para o visitante conversar. */
  protected readonly entrando = signal(false);
  protected readonly conversa = computed(() => `/imoveis/${this.id()}/conversa`);

  constructor() {
    // O visitante entrou sem sair daqui: a API pode responder que o imóvel é dele.
    toObservable(this.sessao.proprietario)
      .pipe(
        pairwise(),
        filter(([antes, agora]) => antes === null && !!agora),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.anuncio.reload());
  }

  protected readonly conversar = (): Promise<boolean> => {
    this.entrando.set(false);
    return this.router.navigateByUrl(this.conversa());
  };
}
