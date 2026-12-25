import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap, timeout } from 'rxjs';

const IBGE = 'https://servicodados.ibge.gov.br/api/v1/localidades/estados';
const ESPERA_MAXIMA_EM_MS = 5000;

/** Municípios de cada UF, pela API pública do IBGE. */
@Injectable({ providedIn: 'root' })
export class CidadesService {
  private readonly http = inject(HttpClient);
  private readonly porUf = new Map<string, string[]>();

  listar(uf: string): Observable<string[]> {
    const guardadas = this.porUf.get(uf);
    if (guardadas) return of(guardadas);
    return this.http
      .get<{ nome: string }[]>(`${IBGE}/${uf}/municipios`, { params: { orderBy: 'nome' } })
      .pipe(
        timeout(ESPERA_MAXIMA_EM_MS),
        map((municipios) => {
          const nomes = municipios.map(({ nome }) => nome);
          if (!nomes.length) throw new Error(`O IBGE não devolveu cidades para ${uf}`);
          return nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));
        }),
        tap((nomes) => this.porUf.set(uf, nomes)),
      );
  }
}
