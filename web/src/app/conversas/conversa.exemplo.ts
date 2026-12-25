import { FOTO } from '../imoveis/imovel.exemplo';
import { Assunto, Conversa, Mensagem } from './conversas.query';

/** Usados nos testes, como a API devolve. */
export const CASA = {
  __typename: 'ImovelDaConversa',
  id: 'a1',
  tipo: 'CASA' as const,
  bairro: 'Campeche',
  cidade: 'Florianópolis',
  ativo: true,
  capa: FOTO,
};

/** A conversa sobre a casa, vista pelo Pancho, dono dela. */
export const COM_A_RITA: Assunto & { __typename: string; id: string } = {
  __typename: 'Conversa',
  id: 'c1',
  outro: { __typename: 'Participante', nome: 'Rita', foto: null } as Assunto['outro'],
  imovel: CASA,
};

/** Uma linha da lista, já lida a não ser que a mudança diga outra coisa. */
export function conversa(id: string, nome: string, mudanca: Partial<Conversa> = {}): Conversa {
  return {
    ...COM_A_RITA,
    id,
    outro: { ...COM_A_RITA.outro, nome },
    ultimaMensagem: {
      __typename: 'UltimaMensagem',
      trecho: 'Aceita gato?',
      criadaEm: '2026-12-24T15:30:00.000Z',
      minha: false,
    } as Conversa['ultimaMensagem'],
    naoLidas: 0,
    ...mudanca,
  };
}

/** Do outro participante, a não ser que a mudança diga que é da própria pessoa. */
export function mensagem(numero: number, mudanca: Partial<Mensagem> = {}): Mensagem {
  return {
    __typename: 'Mensagem',
    numero,
    texto: `Mensagem ${numero}`,
    // Meio-dia, para o dia ser o mesmo em qualquer fuso do Brasil.
    criadaEm: '2026-12-24T15:30:00.000Z',
    minha: false,
    ...mudanca,
  } as Mensagem;
}

/** De `primeira` até `ultima`, em ordem. */
export function mensagens(primeira: number, ultima: number): Mensagem[] {
  return Array.from({ length: ultima - primeira + 1 }, (_, i) => mensagem(primeira + i));
}

/** Recusa da API, como ela chega pelo GraphQL. */
export const recusa = (codigo: string, message: string, campos: object[] = []) => ({
  errors: [{ message, extensions: { originalError: { codigo, message, campos } } }],
});
