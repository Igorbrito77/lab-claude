const ID = '[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const CONVERSA = new RegExp(`^/((imoveis|candidatos)/${ID}/conversa|conversas/${ID})$`, 'i');
const IMOVEL = new RegExp(`^/imoveis/${ID}$`, 'i');

/**
 * Para onde ir depois do login, que só pode ser uma conversa ou a tela de um imóvel. Qualquer outro valor é
 * ignorado, para ninguém montar um link que leve a pessoa a outro lugar logo depois de ela entrar.
 */
export function lerVoltar(endereco: unknown): string | null {
  if (typeof endereco !== 'string') return null;
  return CONVERSA.test(endereco) || IMOVEL.test(endereco) ? endereco : null;
}

/** Se quem pediu o login foi uma conversa, que não abre sem ele. */
export function eDeConversa(voltar: string | null): boolean {
  return !!voltar && CONVERSA.test(voltar);
}

/** A tela de login, que depois leva de volta a `url` se ela estiver entre as permitidas. */
export function loginPedidoEm(url: string): string {
  const voltar = lerVoltar(url);
  return voltar ? `/entrar?voltar=${encodeURIComponent(voltar)}` : '/entrar';
}
