import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { Imovel, SituacaoImovel } from './imovel.model';
import { INATIVAR_IMOVEL, REATIVAR_IMOVEL } from './imoveis.mutation';
import { IMOVEIS } from './imoveis.query';

@Injectable({ providedIn: 'root' })
export class ImoveisService {
  private readonly apollo = inject(Apollo);

  /** Sempre busca na API: a lista muda a cada cadastro, edição ou inativação. */
  listar(situacao: SituacaoImovel): Observable<Imovel[]> {
    return this.apollo
      .query({ query: IMOVEIS, variables: { situacao }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.imoveis));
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
