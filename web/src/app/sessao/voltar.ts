const ID = '[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const CONVERSA = new RegExp(`^/((imoveis|candidatos)/${ID}/conversa|conversas/${ID})$`, 'i');

/**
 * Para onde ir depois do login, que só pode ser uma conversa. Qualquer outro valor é ignorado, para ninguém
 * montar um link que leve a pessoa a outro lugar logo depois de ela entrar.
 */
export function lerVoltar(endereco: unknown): string | null {
  return typeof endereco === 'string' && CONVERSA.test(endereco) ? endereco : null;
}

/** A tela de login, que depois leva de volta a `url` se ela for de uma conversa. */
export function loginPedidoEm(url: string): string {
  const voltar = lerVoltar(url);
  return voltar ? `/entrar?voltar=${encodeURIComponent(voltar)}` : '/entrar';
}
