import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable, tap } from 'rxjs';
import { SessaoService } from '../sessao/sessao.service';
import { DadosPerfil, EDITAR_PERFIL } from './perfil.mutation';
import { MEU_PERFIL, Perfil } from './perfil.query';

/** O perfil do proprietário logado. */
@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly apollo = inject(Apollo);
  private readonly sessao = inject(SessaoService);

  buscar(): Observable<Perfil> {
    return this.apollo
      .query({ query: MEU_PERFIL, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.meuPerfil));
  }

  editar(dados: DadosPerfil): Observable<Perfil> {
    return this.apollo.mutate({ mutation: EDITAR_PERFIL, variables: { dados } }).pipe(
      map(({ data }) => data!.editarPerfil),
      tap(({ nome }) => this.sessao.renomear(nome)),
    );
  }
}
