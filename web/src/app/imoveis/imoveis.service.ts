import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { CANDIDATOS, RespostaCandidatos } from './candidatos/candidatos.query';
import { DadosImovel, Imovel, SituacaoImovel } from './imovel.model';
import {
  CADASTRAR_IMOVEL,
  EDITAR_IMOVEL,
  INATIVAR_IMOVEL,
  REATIVAR_IMOVEL,
} from './imoveis.mutation';
import { MEU_IMOVEL, MEUS_IMOVEIS } from './imoveis.query';

/** Imóveis do proprietário logado. */
@Injectable({ providedIn: 'root' })
export class ImoveisService {
  private readonly apollo = inject(Apollo);

  /** Sempre busca na API: a lista muda a cada cadastro, edição ou inativação. */
  listar(situacao: SituacaoImovel): Observable<Imovel[]> {
    return this.apollo
      .query({ query: MEUS_IMOVEIS, variables: { situacao }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.meusImoveis));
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
