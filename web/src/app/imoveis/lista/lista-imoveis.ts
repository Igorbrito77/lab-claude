import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CandidatosService } from '../../candidatos/candidatos.service';
import { lerErro } from '../../comum/erro-api';
import { CartaoImovel } from '../../comum/cartao-imovel/cartao-imovel';
import { Filtros, FiltrosDaUrl } from '../../comum/filtros/filtros-da-url';
import { FiltrosImoveis } from '../../comum/filtros/filtros-imoveis';
import { formatarCep } from '../../comum/formato';
import { manterEnquantoCarrega } from '../../comum/manter-enquanto-carrega';
import { Paginacao } from '../../comum/paginacao/paginacao';
import { Imovel, SituacaoImovel } from '../imovel.model';
import { ImoveisService } from '../imoveis.service';

/** "Meus imóveis": só os do proprietário logado, com as ações dele. */
@Component({
  selector: 'app-lista-imoveis',
  imports: [CartaoImovel, FiltrosImoveis, Paginacao, RouterLink],
  providers: [FiltrosDaUrl],
  templateUrl: './lista-imoveis.html',
  styleUrl: './lista-imoveis.scss',
})
export class ListaImoveis {
  private readonly servico = inject(ImoveisService);
  private readonly candidatosService = inject(CandidatosService);

  protected readonly opcoes: { situacao: SituacaoImovel; rotulo: string }[] = [
    { situacao: 'ATIVO', rotulo: 'Ativos' },
    { situacao: 'INATIVO', rotulo: 'Inativos' },
  ];
  protected readonly formatarCep = formatarCep;

  protected readonly url = inject(FiltrosDaUrl);
  /** Fica no endereço da página, junto com os filtros. */
  protected readonly situacao = computed<SituacaoImovel>(() =>
    this.url.parametros().get('situacao') === 'INATIVO' ? 'INATIVO' : 'ATIVO',
  );
  /** Muda quando a consulta em andamento deixou de valer. */
  private readonly versao = signal(0);
  protected readonly imoveis = rxResource({
    params: () => ({
      situacao: this.situacao(),
      filtros: this.url.filtros(),
      pagina: this.url.pagina(),
      versao: this.versao(),
    }),
    stream: ({ params }) => this.servico.listar(params.situacao, params.filtros, params.pagina),
  });
  /** Trocar entre ativos e inativos não mantém os cartões: as ações de um não servem ao outro. */
  protected readonly exibidos = manterEnquantoCarrega(this.imoveis, this.situacao);
  protected readonly municipios = rxResource({
    params: () => this.situacao(),
    stream: ({ params }) => this.servico.listarMunicipios(params),
  });

  private readonly contagem = rxResource({
    stream: () => this.candidatosService.contarPorImovel(),
  });
  /** Pelo id do imóvel. Se a contagem falhar, fica vazio, e a lista continua funcionando. */
  protected readonly quantidades = computed(
    () =>
      new Map(
        (this.contagem.hasValue() ? this.contagem.value() : []).map((quantidade) => [
          quantidade.imovelId,
          quantidade,
        ]),
      ),
  );

  /** Id do imóvel com a pergunta de inativação aberta. */
  protected readonly confirmando = signal<string | null>(null);
  protected readonly processando = signal<string | null>(null);
  protected readonly aviso = signal('');
  protected readonly erro = signal('');

  private readonly filtros = viewChild.required(FiltrosImoveis);
  private readonly botaoCancelar = viewChild<ElementRef<HTMLButtonElement>>('cancelar');

  constructor() {
    // O botão "Inativar" some ao abrir a pergunta. Sem isto, quem usa teclado perde o foco.
    effect(() => this.botaoCancelar()?.nativeElement.focus());
    this.url.seguir(this.imoveis);
  }

  protected mostrar(situacao: SituacaoImovel): void {
    this.url.escrever({ situacao: situacao === 'INATIVO' ? situacao : null });
    this.limparMensagens();
  }

  protected filtrar(filtros: Filtros): void {
    this.url.mudar(filtros);
    this.limparMensagens();
  }

  protected mudarPagina(pagina: number): void {
    this.url.irPara(pagina);
    this.limparMensagens();
    this.filtros().irParaOComeco();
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
      if (this.situacao() !== nova) this.tirarDaLista(id);
      // O imóvel pode ter sido o único do lugar dele, ou o primeiro na outra situação.
      this.municipios.reload();
    } catch (erro) {
      this.erro.set(lerErro(erro).mensagem);
    } finally {
      this.processando.set(null);
    }
  }

  /** O cartão sai na hora, e a página é pedida de novo, para o próximo imóvel ocupar a vaga. */
  private tirarDaLista(id: string): void {
    if (this.imoveis.hasValue()) {
      const { itens, total, ...posicao } = this.imoveis.value();
      const restantes = itens.filter((imovel) => imovel.id !== id);
      this.imoveis.set({
        ...posicao,
        itens: restantes,
        total: total - (itens.length - restantes.length),
      });
      this.imoveis.reload();
    } else {
      // A página ou um filtro mudou durante o envio, e a resposta a caminho ainda pode trazer o imóvel.
      this.versao.update((versao) => versao + 1);
    }
  }

  private limparMensagens(): void {
    this.confirmando.set(null);
    this.aviso.set('');
    this.erro.set('');
  }
}
