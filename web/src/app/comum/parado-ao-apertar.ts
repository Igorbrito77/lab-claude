import { DOCUMENT, inject, Injectable, linkedSignal, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, fromEvent, map, merge, Observable, startWith, switchMap, take } from 'rxjs';

@Injectable({ providedIn: 'root' })
class Mouse {
  private readonly pagina = inject(DOCUMENT);

  readonly apertado = toSignal(
    this.ouvir('mousedown').pipe(
      filter(({ button }) => button === 0),
      switchMap(() =>
        this.soltar().pipe(
          take(1),
          map(() => false),
          startWith(true),
        ),
      ),
    ),
    { initialValue: false },
  );

  /**
   * Nem sempre há `mouseup`: arrastar um link termina em `dragend`, e o navegador pode ficar com o evento ao
   * abrir a lista de um `<select>`. Nesse caso, vale o próximo sinal de que nada está apertado.
   */
  private soltar(): Observable<unknown> {
    return merge(
      this.ouvir('mouseup'),
      this.ouvir('dragend'),
      this.ouvir('keydown'),
      this.ouvir('mousemove').pipe(filter(({ buttons }) => !buttons)),
    );
  }

  /** Antes de qualquer elemento, que poderia interromper o evento. */
  private ouvir<T extends keyof DocumentEventMap>(evento: T): Observable<DocumentEventMap[T]> {
    return fromEvent<DocumentEventMap[T]>(this.pagina, evento, { capture: true });
  }
}

/**
 * O valor de `atual`, que não muda enquanto o mouse está apertado. É para o erro que aparece quando o campo
 * perde o foco: ele surgiria ao apertar, moveria o que está abaixo, e o clique em um link dali se perderia,
 * porque o mouse seria solto fora dele.
 */
export function paradoAoApertar<T>(atual: () => T): Signal<T> {
  const { apertado } = inject(Mouse);
  return linkedSignal<{ parado: boolean; valor: T }, T>({
    source: () => ({ parado: apertado(), valor: atual() }),
    computation: ({ parado, valor }, anterior) => (parado && anterior ? anterior.value : valor),
  }).asReadonly();
}
