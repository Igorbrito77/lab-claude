import { inject, Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { map, Observable } from 'rxjs';
import {
  CANDIDATOS,
  CANDIDATOS_POR_IMOVEL,
  ConsultaDeCandidatos,
  ImovelComCandidatos,
  IMOVEIS_COM_CANDIDATOS,
  PaginaDeCandidatos,
  QuantidadeDeCandidatos,
} from './candidatos.query';

/** Quem quer alugar os imóveis do proprietário logado. */
@Injectable({ providedIn: 'root' })
export class CandidatosService {
  private readonly apollo = inject(Apollo);

  /**
   * Do mais recente ao mais antigo. Não se junta a uma consulta igual que esteja a caminho: ela pode ser de
   * antes de alguém chegar.
   */
  listar(consulta: ConsultaDeCandidatos): Observable<PaginaDeCandidatos> {
    return this.apollo
      .query({
        query: CANDIDATOS,
        variables: consulta,
        fetchPolicy: 'network-only',
        context: { queryDeduplication: false },
      })
      .pipe(map(({ data }) => data!.candidatos));
  }

  /** Os que têm ao menos um candidato, ativos e inativos. */
  listarImoveis(): Observable<ImovelComCandidatos[]> {
    return this.apollo
      .query({ query: IMOVEIS_COM_CANDIDATOS, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.imoveisComCandidatos));
  }

  contarPorImovel(): Observable<QuantidadeDeCandidatos[]> {
    return this.apollo
      .query({ query: CANDIDATOS_POR_IMOVEL, fetchPolicy: 'network-only' })
      .pipe(map(({ data }) => data!.candidatosPorImovel));
  }
}
