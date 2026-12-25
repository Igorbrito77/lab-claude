import {
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

/** A mesma resposta para a que não existe e para a de outras pessoas. */
export class ConversaNaoEncontrada extends NotFoundException {
  constructor() {
    super({
      codigo: 'CONVERSA_NAO_ENCONTRADA',
      message: 'Conversa não encontrada.',
    });
  }
}

export class ConversaNoProprioImovel extends ConflictException {
  constructor() {
    super({
      codigo: 'CONVERSA_NO_PROPRIO_IMOVEL',
      message: 'Este imóvel é seu.',
    });
  }
}

export class MuitasMensagens extends HttpException {
  constructor() {
    super(
      {
        codigo: 'MUITAS_MENSAGENS',
        message:
          'Você enviou muitas mensagens em pouco tempo. Espere um minuto e tente de novo.',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
