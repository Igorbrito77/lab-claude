import { HttpErrorResponse } from '@angular/common/http';
import { CombinedGraphQLErrors } from '@apollo/client';
import { lerErro } from './erro-api';

describe('lerErro', () => {
  it('lê o código, a mensagem e os campos da recusa da API', () => {
    const campos = [{ campo: 'cep', mensagem: 'Informe um CEP com 8 dígitos' }];
    const erro = new CombinedGraphQLErrors({
      errors: [
        {
          message: 'Confira os campos',
          extensions: {
            originalError: { codigo: 'DADOS_INVALIDOS', message: 'Confira os campos', campos },
          },
        },
      ],
    });

    expect(lerErro(erro)).toEqual({
      codigo: 'DADOS_INVALIDOS',
      mensagem: 'Confira os campos',
      campos,
    });
  });

  it('lê a recusa do envio de foto, que não passa pelo GraphQL', () => {
    const error = { codigo: 'FOTO_INVALIDA', message: 'Use uma foto de até 5 MB.' };

    expect(lerErro(new HttpErrorResponse({ status: 413, error }))).toEqual({
      codigo: 'FOTO_INVALIDA',
      mensagem: 'Use uma foto de até 5 MB.',
      campos: [],
    });
  });

  it.each([
    ['falha de rede', new Error('Failed to fetch')],
    ['envio de foto sem conexão', new HttpErrorResponse({ status: 0, error: null })],
    ['página de erro do proxy', new HttpErrorResponse({ status: 504, error: 'Gateway Timeout' })],
    [
      'erro interno, sem mostrar o detalhe técnico',
      new CombinedGraphQLErrors({ errors: [{ message: 'relation "imovel" does not exist' }] }),
    ],
  ])('usa mensagem genérica em %s', (_caso, erro) => {
    expect(lerErro(erro)).toEqual({
      codigo: null,
      mensagem: 'Não foi possível falar com o servidor. Tente de novo.',
      campos: [],
    });
  });
});
