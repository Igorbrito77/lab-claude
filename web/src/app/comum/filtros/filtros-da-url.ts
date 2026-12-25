import { computed, effect, inject, Injectable, Resource, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { ROTULOS_DE_TIPO, TipoImovel, UFS } from '../../imoveis/imovel.model';
import { emCentavos } from '../formato';
import { Posicao } from '../paginacao/pagina';

/** Só com o que foi informado, como a API recebe em `FiltrosImovelInput`. */
export interface Filtros {
  cidade?: string;
  uf?: string;
  bairro?: string;
  tipo?: TipoImovel;
  quartosMinimo?: number;
  /** Decimal em texto, com ponto. */
  precoMinimo?: string;
  precoMaximo?: string;
}

/** Nome de cada filtro no endereço da página. */
const PARAMETROS: Record<keyof Filtros, string> = {
  cidade: 'cidade',
  uf: 'uf',
  bairro: 'bairro',
  tipo: 'tipo',
  quartosMinimo: 'quartos',
  precoMinimo: 'precoMinimo',
  precoMaximo: 'precoMaximo',
};
const NOMES = Object.keys(PARAMETROS) as (keyof Filtros)[];

export function iguais(a: Filtros, b: Filtros): boolean {
  return NOMES.every((nome) => a[nome] === b[nome]);
}

/** Tira o que não foi informado. */
export function soInformados(filtros: Filtros): Filtros {
  return Object.fromEntries(
    Object.entries(filtros).filter(([, valor]) => valor !== undefined && valor !== ''),
  );
}

/** Valor que a API recusaria é ignorado: o link pode ter sido editado à mão ou estar velho. */
export function lerFiltros(parametros: ParamMap): Filtros {
  const ler = (nome: keyof Filtros) => parametros.get(PARAMETROS[nome])?.trim() ?? '';
  const texto = (nome: keyof Filtros) => (ler(nome).length <= 80 ? ler(nome) : '');
  const preco = (nome: keyof Filtros) =>
    /^\d{1,10}(\.\d{1,2})?$/.test(ler(nome)) ? ler(nome) : '';

  const comMunicipio = !!texto('cidade') && UFS.includes(ler('uf'));
  const [precoMinimo, precoMaximo] = [preco('precoMinimo'), preco('precoMaximo')];
  const faixaInvertida =
    !!precoMinimo && !!precoMaximo && emCentavos(precoMinimo) > emCentavos(precoMaximo);

  return soInformados({
    ...(comMunicipio && { cidade: texto('cidade'), uf: ler('uf'), bairro: texto('bairro') }),
    ...(Object.hasOwn(ROTULOS_DE_TIPO, ler('tipo')) && { tipo: ler('tipo') as TipoImovel }),
    ...(/^[1-4]$/.test(ler('quartosMinimo')) && { quartosMinimo: Number(ler('quartosMinimo')) }),
    ...(!faixaInvertida && { precoMinimo, precoMaximo }),
  });
}

/** O maior `Int` da API. */
const MAIOR_PAGINA = 2 ** 31 - 1;

/** O que não for um número de 1 em diante vale como a primeira. O que passar da última, a API resolve. */
export function lerPagina(parametros: ParamMap): number {
  const texto = parametros.get('pagina') ?? '';
  return /^[1-9]\d*$/.test(texto) ? Math.min(Number(texto), MAIOR_PAGINA) : 1;
}

/** O nulo tira do endereço o parâmetro que não foi informado. */
export function escreverFiltros(filtros: Filtros): Params {
  return Object.fromEntries(NOMES.map((nome) => [PARAMETROS[nome], filtros[nome] ?? null]));
}

/**
 * Filtros e página da lista guardados no endereço, que é a única fonte deles: recarregar, voltar e enviar o
 * link funcionam sem mais nada. Cada listagem declara o seu em `providers`.
 */
@Injectable()
export class FiltrosDaUrl {
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly parametros = toSignal(this.rota.queryParamMap, { requireSync: true });
  readonly filtros = computed(() => lerFiltros(this.parametros()), { equal: iguais });
  readonly algum = computed(() => Object.keys(this.filtros()).length > 0);
  readonly pagina = computed(() => lerPagina(this.parametros()));

  mudar(filtros: Filtros): void {
    this.escrever(escreverFiltros(filtros));
  }

  /**
   * Muda o que a lista mostra, e por isso ela recomeça da primeira página. Substitui a entrada do histórico:
   * "voltar" não desfaz filtro por filtro.
   */
  escrever(queryParams: Params): void {
    this.navegar({ ...queryParams, pagina: null }, true);
  }

  /** Cada página é uma entrada do histórico: "voltar" retorna à anterior. */
  irPara(pagina: number): void {
    this.navegar({ pagina: pagina === 1 ? null : pagina }, false);
  }

  /** Se a página pedida não existe mais, a API devolve a última, e o endereço passa a dizer qual foi. */
  seguir(lista: Resource<Posicao | undefined>): void {
    effect(() => {
      const devolvida = lista.hasValue() ? lista.value().pagina : null;
      if (devolvida && devolvida !== untracked(this.pagina)) {
        this.navegar({ pagina: devolvida === 1 ? null : devolvida }, true);
      }
    });
  }

  private navegar(queryParams: Params, replaceUrl: boolean): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
