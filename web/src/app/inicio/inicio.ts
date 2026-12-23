import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Apollo } from 'apollo-angular';
import { catchError, map, of } from 'rxjs';
import { SAUDE } from './saude.query';

type Situacao = 'carregando' | 'no-ar' | 'banco-fora' | 'api-fora';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.html',
})
export class Inicio {
  protected readonly situacao = toSignal(
    inject(Apollo)
      .query({ query: SAUDE, fetchPolicy: 'network-only' })
      .pipe(
        map(({ data }): Situacao => (data?.saude.banco ? 'no-ar' : 'banco-fora')),
        catchError(() => of<Situacao>('api-fora')),
      ),
    { initialValue: 'carregando' as Situacao },
  );
}
