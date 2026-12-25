import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { CANDIDATOS, RespostaCandidatos } from './candidatos/candidatos.query';
import { DadosImovel, Imovel, Municipio, SituacaoImovel } from './imovel.model';
import {
  CADASTRAR_IMOVEL,
  EDITAR_IMOVEL,
  INATIVAR_IMOVEL,
  REATIVAR_IMOVEL,
} from './imoveis.mutation';
import { MEU_IMOVEL, MEUS_IMOVEIS, MEUS_MUNICIPIOS } from './imoveis.query';

/** Imóveis do proprietário logado. */
@Injectable({ providedIn: 'root' })
export class ImoveisService {
  private readonly apollo = inject(Apollo);

  /**
   * Sempre busca na API: a lista muda a cada cadastro, edição ou inativação. Por isso também não se
   * junta a uma consulta igual que esteja a caminho, que pode trazer a situação de antes.
   */
  listar(situacao: SituacaoImovel, filtros: Filtros): Observable<Imovel[]> {
    return this.apollo
      .query({
        query: MEUS_IMOVEIS,
        variables: { situacao, filtros },
        fetchPolicy: 'network-only',
        context: { queryDeduplication: false },
      })
      .pipe(map(({ data }) => data!.meusImoveis));
  }

  listarMunicipios(situacao: SituacaoImovel): Observable<Municipio[]> {
    return this.apollo
      .query({
        query: MEUS_MUNICIPIOS,
        variables: { situacao },
        fetchPolicy: 'network-only',
        context: { queryDeduplication: false },
      })
      .pipe(map(({ data }) => data!.meusMunicipios));
  }

  buscar(id: string): Observable<Imovel> {
    return this.apollo
      .query({ query: MEU_IMOVEL, variables: { id }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.meuImovel));
  }

  /** Os interessados em um imóvel, junto com os dados dele. */
  listarCandidatos(imovelId: string): Observable<RespostaCandidatos> {
    return this.apollo
      .query({ query: CANDIDATOS, variables: { imovelId }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!));
  }

  cadastrar(dados: DadosImovel): Observable<Imovel> {
    return this.apollo
      .mutate({ mutation: CADASTRAR_IMOVEL, variables: { dados } })
      .pipe(map(({ data }) => data!.cadastrarImovel));
  }

  editar(id: string, dados: DadosImovel): Observable<Imovel> {
    return this.apollo
      .mutate({ mutation: EDITAR_IMOVEL, variables: { id, dados } })
      .pipe(map(({ data }) => data!.editarImovel));
  }

  inativar(id: string): Observable<Imovel> {
    return this.apollo
      .mutate({ mutation: INATIVAR_IMOVEL, variables: { id } })
      .pipe(map(({ data }) => data!.inativarImovel));
  }

  reativar(id: string): Observable<Imovel> {
    return this.apollo
      .mutate({ mutation: REATIVAR_IMOVEL, variables: { id } })
      .pipe(map(({ data }) => data!.reativarImovel));
  }
}
