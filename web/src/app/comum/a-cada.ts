import { filter, fromEvent, merge, Observable, timer } from 'rxjs';

/**
 * Avisa quando é hora de perguntar algo à API de novo: a cada `intervalo` e, com a aba escondida, só na hora
 * em que ela volta a aparecer.
 */
export function aCada(intervalo: number, pagina: Document, primeira = 0): Observable<unknown> {
  return merge(timer(primeira, intervalo), fromEvent(pagina, 'visibilitychange')).pipe(
    filter(() => !pagina.hidden),
  );
}
