import { Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { lerErro } from '../../comum/erro-api';
import { formatarCep, formatarDecimal, formatarReais } from '../../comum/formato';
import { Imovel, ROTULOS_DE_TIPO, SituacaoImovel } from '../imovel.model';
import { ImoveisService } from '../imoveis.service';

@Component({
  selector: 'app-lista-imoveis',
  imports: [RouterLink],
  templateUrl: './lista-imoveis.html',
  styleUrl: './lista-imoveis.scss',
})
export class ListaImoveis {
  private readonly servico = inject(ImoveisService);

  protected readonly opcoes: { situacao: SituacaoImovel; rotulo: string }[] = [
    { situacao: 'ATIVO', rotulo: 'Ativos' },
    { situacao: 'INATIVO', rotulo: 'Inativos' },
  ];
  protected readonly rotulos = ROTULOS_DE_TIPO;
  protected readonly formatarCep = formatarCep;
  protected readonly formatarDecimal = formatarDecimal;
  protected readonly formatarReais = formatarReais;

  protected readonly situacao = signal<SituacaoImovel>('ATIVO');
  protected readonly imoveis = rxResource({
    params: () => this.situacao(),
    stream: ({ params }) => this.servico.listar(params),
  });

  /** Id do imóvel com a pergunta de inativação aberta. */
  protected readonly confirmando = signal<string | null>(null);
  protected readonly processando = signal<string | null>(null);
  protected readonly aviso = signal('');
  protected readonly erro = signal('');

  private readonly botaoCancelar = viewChild<ElementRef<HTMLButtonElement>>('cancelar');

  constructor() {
    // O botão "Inativar" some ao abrir a pergunta. Sem isto, quem usa teclado perde o foco.
    effect(() => this.botaoCancelar()?.nativeElement.focus());
  }

  protected mostrar(situacao: SituacaoImovel): void {
    this.situacao.set(situacao);
    this.limparMensagens();
  }

  protected perguntar(imovel: Imovel): void {
    this.limparMensagens();
    this.confirmando.set(imovel.id);
  }

  protected inativar(imovel: Imovel): Promise<void> {
    return this.mudarSituacao(imovel, 'INATIVO');
  }

  protected reativar(imovel: Imovel): Promise<void> {
    return this.mudarSituacao(imovel, 'ATIVO');
  }

  private async mudarSituacao({ id }: Imovel, nova: SituacaoImovel): Promise<void> {
    this.erro.set('');
    this.processando.set(id);
    try {
      const pedido = nova === 'ATIVO' ? this.servico.reativar(id) : this.servico.inativar(id);
      await firstValueFrom(pedido);
      this.confirmando.set(null);
      this.aviso.set(nova === 'ATIVO' ? 'Imóvel reativado.' : 'Imóvel inativado.');
      // Se a pessoa trocou de lista durante o envio, a lista na tela já é a certa.
      if (this.situacao() !== nova) {
        this.imoveis.update((lista) => lista?.filter((imovel) => imovel.id !== id));
      }
    } catch (erro) {
      this.erro.set(lerErro(erro).mensagem);
    } finally {
      this.processando.set(null);
    }
  }

  private limparMensagens(): void {
    this.confirmando.set(null);
    this.aviso.set('');
    this.erro.set('');
  }
}
