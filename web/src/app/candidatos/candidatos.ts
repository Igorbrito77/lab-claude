import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { lerErro } from '../comum/erro-api';
import { levarAte } from '../comum/levar-ate';
import { manterEnquantoCarrega } from '../comum/manter-enquanto-carrega';
import { descreverPosicao } from '../comum/paginacao/pagina';
import { Paginacao } from '../comum/paginacao/paginacao';
import { ImoveisService } from '../imoveis/imoveis.service';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { FiltrosDeCandidatos } from './candidatos.query';
import { CandidatosService } from './candidatos.service';
import { CartaoCandidato } from './cartao/cartao-candidato';
import { ResumoImovel } from './imovel/resumo-imovel';
import { descreverOpcao, montarOpcoes } from './opcoes-de-imovel';

const ESPERA_DA_BUSCA_EM_MS = 500;

/**
 * Quem quer alugar os imóveis do proprietário logado, todos em um lugar. Mostrar uma página já marca os
 * pedidos dela como vistos. Para a lista não mudar por causa disso, tudo o que é consultado até a pessoa
 * sair leva a mesma `visita`, a hora em que ela começou.
 */
@Component({
  selector: 'app-candidatos',
  imports: [CartaoCandidato, Paginacao, ResumoImovel, RouterLink],
  templateUrl: './candidatos.html',
  styleUrl: './candidatos.scss',
})
export class Candidatos {
  private readonly servico = inject(CandidatosService);
  private readonly imoveisService = inject(ImoveisService);
  private readonly notificacoes = inject(NotificacoesService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  /** Id do imóvel escolhido, vindo do endereço da página. Vazio é "todos". */
  readonly imovel = input('', { transform: textoDoEndereco });
  /** Id do pedido de uma notificação do sino. Sai do endereço assim que a lista chega. */
  readonly pedido = input('', { transform: idDoEndereco });

  // Quem vem do sino recomeça sem estes filtros: eles poderiam esconder o pedido da notificação.
  protected readonly soNovos = linkedSignal<string, boolean>({
    source: this.pedido,
    computation: (pedido, anterior) => !pedido && !!anterior?.value,
  });
  /** O que está no campo. Nunca vai para o endereço da página: é dado pessoal do candidato. */
  protected readonly busca = linkedSignal<string, string>({
    source: this.pedido,
    computation: (pedido, anterior) => (pedido ? '' : (anterior?.value ?? '')),
  });
  /** O que já foi para a API. */
  private readonly buscaEmVigor = linkedSignal<string, string>({
    source: this.pedido,
    computation: (pedido, anterior) => (pedido ? '' : (anterior?.value ?? '')),
  });

  private readonly filtros = computed<FiltrosDeCandidatos>(() => ({
    ...(this.imovel() && { imovelId: this.imovel() }),
    ...(this.soNovos() && { soNovos: true }),
    ...(this.buscaEmVigor() && { busca: this.buscaEmVigor() }),
  }));
  /** Filtro novo recomeça da primeira. É um objeto para pedir de novo mesmo que o número não mude. */
  private readonly pedida = linkedSignal<
    { filtros: FiltrosDeCandidatos; pedido: string },
    { pagina: number; pedido?: string }
  >({
    source: () => ({ filtros: this.filtros(), pedido: this.pedido() }),
    computation: ({ filtros, pedido }, anterior) => {
      if (pedido) return { pagina: 1, pedido };
      // O pedido só saiu do endereço, depois de usado: a lista que está na tela continua valendo.
      return anterior?.source.filtros === filtros ? anterior.value : { pagina: 1 };
    },
  });
  private visita?: string;
  /** Ids já marcados nesta visita: eles continuam "Novo" na tela, e não são marcados outra vez. */
  private readonly marcados = new Set<string>();

  protected readonly consulta = rxResource({
    params: () => ({ filtros: this.filtros(), ...this.pedida() }),
    stream: ({ params }) => {
      if (params.pedido) this.recomecarVisita();
      return this.servico
        .listar({ ...params, visita: this.visita })
        .pipe(tap(({ visita }) => (this.visita = visita)));
    },
  });
  /** Ao trocar de imóvel, os pedidos do anterior não ficam na tela com o nome do novo. */
  protected readonly lista = manterEnquantoCarrega(this.consulta, this.imovel);

  /** Só os que têm candidato. */
  protected readonly imoveis = rxResource({ stream: () => this.servico.listarImoveis() });
  protected readonly opcoes = computed(() =>
    montarOpcoes(this.imoveis.hasValue() ? this.imoveis.value() : []),
  );

  protected readonly consultaDoImovel = rxResource({
    params: () => this.imovel() || undefined,
    stream: ({ params }) => this.imoveisService.buscar(params),
  });
  protected readonly escolhido = computed(() =>
    this.consultaDoImovel.hasValue() ? this.consultaDoImovel.value() : undefined,
  );
  private readonly temOpcao = computed(() => this.opcoes().some(({ id }) => id === this.imovel()));
  /** A opção do que não está na lista, para o campo não dizer "Todos" com um imóvel escolhido. */
  protected readonly opcaoDeFora = computed(() => {
    const id = this.imovel();
    if (!id || this.temOpcao()) return null;
    const imovel = this.escolhido();
    return { id, rotulo: imovel ? descreverOpcao(imovel) : 'Imóvel escolhido' };
  });

  /** Não existe ou é de outro proprietário. */
  protected readonly naoEncontrado = computed(() => {
    const erro = this.consultaDoImovel.error();
    return !!erro && lerErro(erro).codigo === 'IMOVEL_NAO_ENCONTRADO';
  });
  /** Espera a resposta do imóvel, que pode explicar por que a outra consulta falhou. */
  protected readonly falhou = computed(
    () =>
      !this.consulta.isLoading() &&
      !this.consultaDoImovel.isLoading() &&
      (!!this.consulta.error() || !!this.consultaDoImovel.error()),
  );
  protected readonly pronto = computed(
    () => !!this.lista() && (!this.imovel() || !!this.escolhido()),
  );

  /** Por que a lista está vazia. Sem nenhum candidato, a busca e "Só novos" não são o motivo. */
  protected readonly vazio = computed(() => {
    if (this.lista()?.total) return null;
    const nenhum = this.imovel() ? !this.temOpcao() : !this.opcoes().length;
    const semOutroFiltro = !this.soNovos() && !this.buscaEmVigor();
    if (semOutroFiltro || (this.imoveis.hasValue() && nenhum)) {
      return this.imovel() ? 'imovel' : 'todos';
    }
    return 'filtros';
  });
  protected readonly quantidade = computed(() => {
    const lista = this.lista();
    if (!lista || !this.pronto()) return '';
    const { total } = lista;
    if (!total) return this.vazio() === 'filtros' ? 'Nenhum candidato encontrado' : '';
    return (total === 1 ? '1 candidato' : `${total} candidatos`) + descreverPosicao(lista);
  });
  protected readonly filtrando = computed(
    () => !!this.imovel() || this.soNovos() || !!this.busca().trim(),
  );

  private readonly textoDaQuantidade =
    viewChild.required<ElementRef<HTMLElement>>('textoDaQuantidade');

  constructor() {
    effect((aoDigitarDeNovo) => {
      const texto = this.busca().trim();
      const espera = setTimeout(() => this.buscaEmVigor.set(texto), ESPERA_DA_BUSCA_EM_MS);
      aoDigitarDeNovo(() => clearTimeout(espera));
    });

    // Recarregar ou copiar o link não deve levar de volta a este pedido.
    effect(() => {
      if (this.pedido() && this.consulta.hasValue()) this.escolher(this.imovel());
    });

    // Marca só quem a tela mostrou. Os das outras páginas, e quem pedir depois, continuam não vistos.
    effect(() => {
      if (!this.pronto()) return;
      const ids = this.lista()!
        .itens.filter(({ id, novo }) => novo && !this.marcados.has(id))
        .map(({ id }) => id);
      if (!ids.length) return;
      ids.forEach((id) => this.marcados.add(id));
      this.notificacoes.marcarComoLidas(ids);
    });
  }

  /** Substitui a entrada do histórico: "voltar" sai da tela, em vez de desfazer escolha por escolha. */
  protected escolher(imovel: string): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { imovel: imovel || null },
      replaceUrl: true,
    });
  }

  /** Sair do campo ou teclar Enter busca sem esperar. */
  protected buscarAgora(): void {
    this.buscaEmVigor.set(this.busca().trim());
  }

  protected mudarPagina(pagina: number): void {
    this.pedida.set({ pagina });
    levarAte(this.textoDaQuantidade().nativeElement);
  }

  protected limpar(): void {
    this.soNovos.set(false);
    this.busca.set('');
    this.buscarAgora();
    if (this.imovel()) this.escolher('');
    this.focarNaQuantidade();
  }

  protected tentarDeNovo(): void {
    for (const consulta of [this.consulta, this.consultaDoImovel, this.imoveis]) {
      if (consulta.error()) consulta.reload();
    }
    this.focarNaQuantidade();
  }

  /** Para o que some depois do clique. Sem isto, quem usa teclado perde o foco. */
  protected focarNaQuantidade(): void {
    this.textoDaQuantidade().nativeElement.focus();
  }

  /** A lista na tela pode ser de antes da notificação. */
  private recomecarVisita(): void {
    this.visita = undefined;
    this.marcados.clear();
    this.imoveis.reload();
  }
}

function textoDoEndereco(valor: unknown): string {
  return String(valor ?? '');
}

/** Um id tem 36 caracteres, e a API recusa mais. Cortado, o que foi editado à mão só não é encontrado. */
function idDoEndereco(valor: unknown): string {
  return textoDoEndereco(valor).slice(0, 36);
}
