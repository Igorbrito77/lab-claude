import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of, tap, timeout } from 'rxjs';

const ESPERA_MAXIMA_EM_MS = 5000;

/** Logradouro e bairro vêm vazios quando o CEP vale para a cidade inteira. */
export interface EnderecoDoCep {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

type Resposta = Omit<EnderecoDoCep, 'cidade'> & { localidade: string; erro?: unknown };

/** Endereço de cada CEP, pelo ViaCEP. */
@Injectable({ providedIn: 'root' })
export class CepService {
  private readonly http = inject(HttpClient);
  private readonly porCep = new Map<string, EnderecoDoCep | null>();

  /** Recebe os 8 dígitos. Devolve null se o CEP não existir. */
  buscar(cep: string): Observable<EnderecoDoCep | null> {
    const guardado = this.porCep.get(cep);
    if (guardado !== undefined) return of(guardado);
    return this.http.get<Resposta>(`https://viacep.com.br/ws/${cep}/json/`).pipe(
      timeout(ESPERA_MAXIMA_EM_MS),
      map(({ erro, logradouro, bairro, localidade, uf }) =>
        erro ? null : { logradouro, bairro, cidade: localidade, uf },
      ),
      tap((endereco) => this.porCep.set(cep, endereco)),
    );
  }
}
