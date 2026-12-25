import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { lerErro } from '../comum/erro-api';
import { ImoveisService } from '../imoveis/imoveis.service';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { ImovelDoCandidato } from './candidatos.query';
import { CandidatosService } from './candidatos.service';
import { CartaoCandidato } from './cartao/cartao-candidato';
import { descreverOpcao, filtrarCandidatos, listarImoveis } from './filtrar-candidatos';
import { ResumoImovel } from './imovel/resumo-imovel';

/**
 * Quem quer alugar os imóveis do proprietário logado, todos em um lugar. Busca todos uma vez e filtra
 * aqui: abrir a tela já marca os pedidos como lidos, e a API não saberia mais quais são os novos.
 */
@Component({
  selector: 'app-candidatos',
  imports: [CartaoCandidato, ResumoImovel, RouterLink],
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
  readonly imovel = input('', { transform: (valor: unknown) => String(valor ?? '') });
  protected readonly soNovos = signal(false);
  /** Nunca vai para o endereço da página: é dado pessoal do candidato (RN11). */
  protected readonly busca = signal('');

  protected readonly consulta = rxResource({ stream: () => this.servico.listar() });
  private readonly todos = computed(() => (this.consulta.hasValue() ? this.consulta.value() : []));
  protected readonly exibidos = computed(() =>
    filtrarCandidatos(this.todos(), {
      imovel: this.imovel(),
      soNovos: this.soNovos(),
      busca: this.busca(),
    }),
  );

  /** Só os que têm candidato. */
  private readonly imoveis = computed(() => listarImoveis(this.todos()));
  protected readonly opcoes = computed(() =>
    this.imoveis().map((imovel) => ({ id: imovel.id, rotulo: descreverOpcao(imovel) })),
  );

  /** O escolhido que não está na lista: não tem candidato, não existe ou é de outro proprietário. */
  protected readonly semCandidato = rxResource({
    params: () => {
      const escolhido = this.imovel();
      if (!escolhido || !this.consulta.hasValue() || this.consulta.isLoading()) return undefined;
      return this.imoveis().some(({ id }) => id === escolhido) ? undefined : escolhido;
    },
    stream: ({ params }) => this.imoveisService.buscar(params),
  });
  protected readonly escolhido = computed<ImovelDoCandidato | undefined>(
    () =>
      this.imoveis().find(({ id }) => id === this.imovel()) ??
      (this.semCandidato.hasValue() ? this.semCandidato.value() : undefined),
  );
  /** A opção do que não está na lista, para o campo não dizer "Todos" com um imóvel escolhido. */
  protected readonly opcaoDeFora = computed(() => {
    const id = this.imovel();
    if (!id || this.imoveis().some((imovel) => imovel.id === id)) return null;
    const imovel = this.escolhido();
    return { id, rotulo: imovel ? descreverOpcao(imovel) : 'Imóvel escolhido' };
  });

  protected readonly naoEncontrado = computed(() => {
    const erro = this.semCandidato.error();
    return !!erro && lerErro(erro).codigo === 'IMOVEL_NAO_ENCONTRADO';
  });
  protected readonly falhou = computed(
    () =>
      (!!this.consulta.error() && !this.consulta.isLoading()) ||
      (!!this.semCandidato.error() && !this.semCandidato.isLoading() && !this.naoEncontrado()),
  );
  protected readonly pronto = computed(
    () => this.consulta.hasValue() && (!this.imovel() || !!this.escolhido()),
  );

  /** Por que a lista está vazia. Sem nenhum candidato, a busca e "Só novos" não são o motivo. */
  protected readonly vazio = computed(() => {
    if (this.exibidos().length) return null;
    if (this.imovel()) {
      return this.imoveis().some(({ id }) => id === this.imovel()) ? 'filtros' : 'imovel';
    }
    return this.todos().length ? 'filtros' : 'todos';
  });
  protected readonly quantidade = computed(() => {
    if (!this.pronto()) return '';
    const quantos = this.exibidos().length;
    if (!quantos) return this.vazio() === 'filtros' ? 'Nenhum candidato encontrado' : '';
    return quantos === 1 ? '1 candidato' : `${quantos} candidatos`;
  });
  protected readonly filtrando = computed(
    () => !!this.imovel() || this.soNovos() || !!this.busca().trim(),
  );

  /** Ids já enviados desta lista: mudar o filtro não marca de novo, e uma lista nova recomeça. */
  private readonly marcados = computed(() => {
    this.todos();
    return new Set<string>();
  });
  private readonly textoDaQuantidade =
    viewChild.required<ElementRef<HTMLElement>>('textoDaQuantidade');

  constructor() {
    this.notificacoes.candidatosPedidos
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.recomecar());

    // Marca só quem a lista mostrou. Os outros, e quem pedir depois da consulta, continuam não lidos.
    effect(() => {
      const marcados = this.marcados();
      const ids = this.exibidos()
        .filter(({ id, lido }) => !lido && !marcados.has(id))
        .map(({ id }) => id);
      if (!ids.length) return;
      ids.forEach((id) => marcados.add(id));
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

  protected limpar(): void {
    this.limparBuscaENovos();
    if (this.imovel()) this.escolher('');
    this.focarNaQuantidade();
  }

  protected tentarDeNovo(): void {
    if (this.consulta.error()) this.consulta.reload();
    else this.semCandidato.reload();
    this.focarNaQuantidade();
  }

  /** Para o que some depois do clique. Sem isto, quem usa teclado perde o foco. */
  protected focarNaQuantidade(): void {
    this.textoDaQuantidade().nativeElement.focus();
  }

  /** Veio do sino: o candidato da notificação não pode ficar escondido por um filtro de antes. */
  private recomecar(): void {
    this.limparBuscaENovos();
    this.consulta.reload();
  }

  private limparBuscaENovos(): void {
    this.soNovos.set(false);
    this.busca.set('');
  }
}
