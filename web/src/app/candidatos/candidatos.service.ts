import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import {
  Candidato,
  CANDIDATOS,
  CANDIDATOS_POR_IMOVEL,
  QuantidadeDeCandidatos,
} from './candidatos.query';

/** Quem quer alugar os imóveis do proprietário logado. */
@Injectable({ providedIn: 'root' })
export class CandidatosService {
  private readonly apollo = inject(Apollo);

  /** Os de todos os imóveis, do mais recente ao mais antigo. */
  listar(): Observable<Candidato[]> {
    return this.apollo
      .query({ query: CANDIDATOS, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.candidatos));
  }

  contarPorImovel(): Observable<QuantidadeDeCandidatos[]> {
    return this.apollo
      .query({ query: CANDIDATOS_POR_IMOVEL, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.candidatosPorImovel));
  }
}
