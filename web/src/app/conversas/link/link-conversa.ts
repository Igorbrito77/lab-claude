import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { JanelaLogin } from '../../sessao/janela-login/janela-login';
import { SessaoService } from '../../sessao/sessao.service';
import { Com } from '../conversas.query';

/**
 * Ícone que abre a conversa com alguém, para ficar ao lado dos outros contatos da pessoa. O visitante faz
 * antes o login, em uma janela.
 */
@Component({
  selector: 'app-link-conversa',
  imports: [JanelaLogin, NgTemplateOutlet, RouterLink],
  templateUrl: './link-conversa.html',
  styleUrl: './link-conversa.scss',
})
export class LinkConversa {
  private readonly router = inject(Router);
  protected readonly sessao = inject(SessaoService);

  readonly com = input.required<Com>();
  /** Do imóvel que o proprietário anuncia ou do pedido do candidato. */
  readonly id = input.required<string>();
  readonly nome = input.required<string>();
  /** Por que ainda não dá para conversar com a pessoa. Com ele, o ícone fica desabilitado e mostra o motivo. */
  readonly bloqueio = input('');

  /** A janela de login está aberta. */
  protected readonly entrando = signal(false);
  protected readonly destino = computed(
    () => `/${this.com() === 'proprietario' ? 'imoveis' : 'candidatos'}/${this.id()}/conversa`,
  );
  protected readonly idDaDica = computed(() => `motivo-sem-conversa-${this.id()}`);
  protected readonly rotulo = computed(() => `Conversar com ${this.nome()}`);

  protected readonly conversar = (): Promise<boolean> => {
    this.entrando.set(false);
    return this.router.navigateByUrl(this.destino());
  };
}
