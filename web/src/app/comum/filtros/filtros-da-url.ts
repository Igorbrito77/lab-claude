import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { ROTULOS_DE_TIPO, TipoImovel, UFS } from '../../imoveis/imovel.model';
import { emCentavos } from '../formato';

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

/** O nulo tira do endereço o parâmetro que não foi informado. */
export function escreverFiltros(filtros: Filtros): Params {
  return Object.fromEntries(NOMES.map((nome) => [PARAMETROS[nome], filtros[nome] ?? null]));
}

/**
 * Filtros guardados no endereço da página, que é a única fonte deles: recarregar, voltar e enviar o
 * link funcionam sem mais nada. Cada listagem declara o seu em `providers`.
 */
@Injectable()
export class FiltrosDaUrl {
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly parametros = toSignal(this.rota.queryParamMap, { requireSync: true });
  readonly filtros = computed(() => lerFiltros(this.parametros()), { equal: iguais });
  readonly algum = computed(() => Object.keys(this.filtros()).length > 0);

  mudar(filtros: Filtros): void {
    this.escrever(escreverFiltros(filtros));
  }

  /** Substitui a entrada do histórico: "voltar" sai da lista, em vez de desfazer filtro por filtro. */
  escrever(queryParams: Params): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
