import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { DadosImovel, Imovel, SituacaoImovel } from './imovel.model';
import {
  CADASTRAR_IMOVEL,
  EDITAR_IMOVEL,
  INATIVAR_IMOVEL,
  REATIVAR_IMOVEL,
} from './imoveis.mutation';
import { IMOVEIS, IMOVEL_POR_ID } from './imoveis.query';

@Injectable({ providedIn: 'root' })
export class ImoveisService {
  private readonly apollo = inject(Apollo);

  /** Sempre busca na API: a lista muda a cada cadastro, edição ou inativação. */
  listar(situacao: SituacaoImovel): Observable<Imovel[]> {
    return this.apollo
      .query({ query: IMOVEIS, variables: { situacao }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.imoveis));
  }

  buscar(id: string): Observable<Imovel> {
    return this.apollo
      .query({ query: IMOVEL_POR_ID, variables: { id }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.imovel));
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
