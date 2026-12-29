import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { abrirNoTopo } from '../abrir-no-topo';
import { FormularioLogin } from '../formulario-login/formulario-login';
import { eDeConversa, lerVoltar } from '../voltar';

@Component({
  selector: 'app-entrar',
  imports: [FormularioLogin, RouterLink],
  templateUrl: './entrar.html',
  styleUrl: '../acesso.scss',
})
export class Entrar {
  private readonly router = inject(Router);

  /** A conversa que pediu o login, ou o imóvel de onde a pessoa saiu. Vem do endereço da página. */
  readonly voltar = input(null, { transform: lerVoltar });
  protected readonly paraConversar = computed(() => eDeConversa(this.voltar()));

  constructor() {
    abrirNoTopo();
  }

  protected readonly seguir = async (): Promise<void> => {
    const voltar = this.voltar();
    // A conversa ocupa o lugar do login no histórico: "voltar" sai dela para o imóvel.
    if (voltar) await this.router.navigateByUrl(voltar, { replaceUrl: true });
    else await this.router.navigateByUrl('/meus-imoveis');
  };
}
