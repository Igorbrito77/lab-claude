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

  it.each([
    ['falha de rede', new Error('Failed to fetch')],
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
