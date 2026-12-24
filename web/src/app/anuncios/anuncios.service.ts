import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { Anuncio, AnuncioAberto } from '../imoveis/imovel.model';
import { DadosInteresse, REGISTRAR_INTERESSE } from './anuncios.mutation';
import { ANUNCIO, ANUNCIOS } from './anuncios.query';

/** O que qualquer pessoa pode fazer, sem login. */
@Injectable({ providedIn: 'root' })
export class AnunciosService {
  private readonly apollo = inject(Apollo);

  listar(): Observable<Anuncio[]> {
    return this.apollo
      .query({ query: ANUNCIOS, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.anuncios));
  }

  buscar(id: string): Observable<AnuncioAberto> {
    return this.apollo
      .query({ query: ANUNCIO, variables: { id }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.anuncio));
  }

  registrarInteresse(imovelId: string, dados: DadosInteresse): Observable<unknown> {
    return this.apollo.mutate({ mutation: REGISTRAR_INTERESSE, variables: { imovelId, dados } });
  }
}
