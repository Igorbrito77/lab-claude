import { HttpException, HttpStatus, NotFoundException } from '@nestjs/common';

export class FotoInvalida extends HttpException {
  constructor(message: string, status = HttpStatus.BAD_REQUEST) {
    super({ codigo: 'FOTO_INVALIDA', message }, status);
  }
}

export class FotoNaoEncontrada extends NotFoundException {
  constructor() {
    super({ codigo: 'FOTO_NAO_ENCONTRADA', message: 'Foto não encontrada.' });
  }
}
