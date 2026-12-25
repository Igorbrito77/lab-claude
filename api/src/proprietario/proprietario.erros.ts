import { ConflictException } from '@nestjs/common';

export class EmailJaCadastrado extends ConflictException {
  constructor() {
    const message = 'Já existe uma conta com este e-mail.';
    super({
      codigo: 'EMAIL_JA_CADASTRADO',
      message,
      campos: [{ campo: 'email', mensagem: message }],
    });
  }
}
