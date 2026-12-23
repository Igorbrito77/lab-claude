import { CombinedGraphQLErrors } from '@apollo/client';

export interface CampoInvalido {
  campo: string;
  mensagem: string;
}

export interface ErroApi {
  /** Código da regra que recusou o pedido, ou null se a falha foi outra (rede, por exemplo). */
  codigo: string | null;
  mensagem: string;
  campos: CampoInvalido[];
}

/** Lê o erro devolvido pelo Apollo. As recusas da API vêm em `extensions.originalError`. */
export function lerErro(erro: unknown): ErroApi {
  if (CombinedGraphQLErrors.is(erro)) {
    const recusa = erro.errors[0]?.extensions?.['originalError'] as
      { codigo?: string; message?: string; campos?: CampoInvalido[] } | undefined;
    if (recusa?.codigo) {
      return {
        codigo: recusa.codigo,
        mensagem: recusa.message ?? 'Não foi possível concluir.',
        campos: recusa.campos ?? [],
      };
    }
  }
  return {
    codigo: null,
    mensagem: 'Não foi possível falar com o servidor. Tente de novo.',
    campos: [],
  };
}
