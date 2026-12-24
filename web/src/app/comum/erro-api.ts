import { HttpErrorResponse } from '@angular/common/http';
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

interface Recusa {
  codigo?: string;
  message?: string;
  campos?: CampoInvalido[];
}

/** Lê o erro devolvido pelo Apollo ou pelo envio de foto. */
export function lerErro(erro: unknown): ErroApi {
  const recusa = lerRecusa(erro);
  if (recusa?.codigo) {
    return {
      codigo: recusa.codigo,
      mensagem: recusa.message ?? 'Não foi possível concluir.',
      campos: recusa.campos ?? [],
    };
  }
  return {
    codigo: null,
    mensagem: 'Não foi possível falar com o servidor. Tente de novo.',
    campos: [],
  };
}

/** No GraphQL a recusa vem em `extensions.originalError`; no HTTP comum, é o corpo da resposta. */
function lerRecusa(erro: unknown): Recusa | null | undefined {
  if (CombinedGraphQLErrors.is(erro)) {
    return erro.errors[0]?.extensions?.['originalError'] as Recusa | undefined;
  }
  return erro instanceof HttpErrorResponse ? (erro.error as Recusa | null) : undefined;
}
