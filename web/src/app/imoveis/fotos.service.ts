import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { lerErro } from '../comum/erro-api';
import { SessaoService } from '../sessao/sessao.service';
import { Foto } from './imovel.model';

/** O arquivo vai por HTTP comum, e não pelo GraphQL. */
@Injectable({ providedIn: 'root' })
export class FotosService {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);

  async enviar(arquivo: File): Promise<Foto> {
    const dados = new FormData();
    dados.append('foto', arquivo);
    try {
      return await firstValueFrom(this.http.post<Foto>('/fotos', dados));
    } catch (erro) {
      if (lerErro(erro).codigo === 'NAO_AUTENTICADO') await this.sessao.encerrada();
      throw erro;
    }
  }
}
