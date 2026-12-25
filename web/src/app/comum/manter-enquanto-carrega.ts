import { linkedSignal, Resource, Signal } from '@angular/core';

/**
 * O valor do recurso, com o anterior no lugar enquanto o próximo não chega, para a tela não piscar. Se o
 * `contexto` mudar, o anterior não serve mais e o valor fica vazio até a resposta. Com erro, também. Ao
 * recarregar, o recurso ainda tem valor, que pode ter sido alterado na tela, e é ele que vale.
 */
export function manterEnquantoCarrega<T>(
  recurso: Resource<T | undefined>,
  contexto: () => unknown = () => undefined,
): Signal<T | undefined> {
  return linkedSignal<{ carregando: boolean; valor?: T; contexto: unknown }, T | undefined>({
    source: () => ({
      carregando: recurso.isLoading(),
      valor: recurso.hasValue() ? recurso.value() : undefined,
      contexto: contexto(),
    }),
    computation: (atual, anterior) =>
      !atual.valor && atual.carregando && anterior && anterior.source.contexto === atual.contexto
        ? anterior.value
        : atual.valor,
  }).asReadonly();
}
