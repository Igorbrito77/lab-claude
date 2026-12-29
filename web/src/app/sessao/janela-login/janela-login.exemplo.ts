/** O jsdom tem o `<dialog>`, mas não sabe abrir nem fechar. */
export function simularJanelas(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
