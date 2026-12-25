import {
  BadRequestException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';

export interface CampoInvalido {
  campo: string;
  mensagem: string;
}

/** Recusa por campo que não cumpre as regras. O front lê `campos` para mostrar cada erro no lugar. */
export class DadosInvalidos extends BadRequestException {
  constructor(campos: CampoInvalido[]) {
    super({
      codigo: 'DADOS_INVALIDOS',
      message: 'Confira os campos informados',
      campos,
    });
  }
}

/** Registrado como APP_PIPE no AppModule, para os testes e2e validarem igual à aplicação. */
export function criarValidacao(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    exceptionFactory: (erros) => new DadosInvalidos(erros.map(paraCampo)),
  });
}

function paraCampo(erro: ValidationError): CampoInvalido {
  const [mensagem = 'Valor inválido'] = Object.values(erro.constraints ?? {});
  return { campo: erro.property, mensagem };
}
