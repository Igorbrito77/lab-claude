/** Leva a tela e o foco a um texto com `tabindex="-1"`. O foco sozinho o deixaria no meio da tela. */
export function levarAte(texto: HTMLElement): void {
  texto.focus({ preventScroll: true });
  texto.scrollIntoView();
}
