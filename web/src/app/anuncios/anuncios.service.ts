import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import { Filtros } from '../comum/filtros/filtros-da-url';
import { Pagina } from '../comum/paginacao/pagina';
import { Anuncio, AnuncioAberto, Municipio } from '../imoveis/imovel.model';
import { DadosInteresse, REGISTRAR_INTERESSE } from './anuncios.mutation';
import { ANUNCIO, ANUNCIOS, MUNICIPIOS_ANUNCIADOS } from './anuncios.query';

/** O que qualquer pessoa pode fazer, sem login. */
@Injectable({ providedIn: 'root' })
export class AnunciosService {
  private readonly apollo = inject(Apollo);

  listar(filtros: Filtros, pagina: number): Observable<Pagina<Anuncio>> {
    return this.apollo
      .query({ query: ANUNCIOS, variables: { filtros, pagina }, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.anuncios));
  }

  listarMunicipios(): Observable<Municipio[]> {
    return this.apollo
      .query({ query: MUNICIPIOS_ANUNCIADOS, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.municipiosAnunciados));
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
