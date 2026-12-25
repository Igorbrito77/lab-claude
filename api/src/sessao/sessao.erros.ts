import { UnauthorizedException } from '@nestjs/common';

export class NaoAutenticado extends UnauthorizedException {
  constructor() {
    super({
      codigo: 'NAO_AUTENTICADO',
      message: 'Entre com seu e-mail e senha para continuar.',
    });
  }
}

/** Mesma resposta para e-mail inexistente e senha errada (RN02 da spec 002). */
export class CredenciaisInvalidas extends UnauthorizedException {
  constructor() {
    super({
      codigo: 'CREDENCIAIS_INVALIDAS',
      message: 'E-mail ou senha incorretos.',
    });
  }
}
