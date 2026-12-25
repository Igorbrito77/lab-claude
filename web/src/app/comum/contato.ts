/** DDD, o 9 e mais 8 dígitos. Só o celular tem WhatsApp. */
const CELULAR = /^\d{2}9\d{8}$/;

/** Conversa com o texto já escrito, que só é enviado pela própria pessoa. Nulo para telefone fixo. */
export function linkDoWhatsApp(telefone: string, texto: string): string | null {
  if (!CELULAR.test(telefone)) return null;
  return `https://wa.me/55${telefone}?text=${encodeURIComponent(texto)}`;
}

export function linkDoTelefone(telefone: string): string {
  return `tel:+55${telefone}`;
}

/** Um e-mail pode ter "?" e "&", que no link acrescentariam outros destinatários à mensagem. */
export function linkDoEmail(email: string): string {
  return `mailto:${encodeURIComponent(email).replace('%40', '@')}`;
}
