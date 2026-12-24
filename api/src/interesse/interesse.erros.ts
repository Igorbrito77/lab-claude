import { ConflictException } from '@nestjs/common';

export class InteresseNoProprioImovel extends ConflictException {
  constructor() {
    super({
      codigo: 'INTERESSE_NO_PROPRIO_IMOVEL',
      message: 'Este imóvel é seu.',
    });
  }
}

export class InteresseRepetido extends ConflictException {
  constructor() {
    super({
      codigo: 'INTERESSE_REPETIDO',
      message: 'Requisição já feita: este e-mail já foi enviado neste imóvel.',
    });
  }
}
