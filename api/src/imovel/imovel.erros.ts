import { ConflictException, NotFoundException } from '@nestjs/common';

export class EnderecoDuplicado extends ConflictException {
  constructor(imovelInativo: boolean) {
    super({
      codigo: 'ENDERECO_DUPLICADO',
      message: imovelInativo
        ? 'Este endereço já está cadastrado em um imóvel inativo. Reative o imóvel existente.'
        : 'Este endereço já está cadastrado.',
      imovelInativo,
    });
  }
}

export class ImovelInativo extends ConflictException {
  constructor() {
    super({
      codigo: 'IMOVEL_INATIVO',
      message: 'Este imóvel está inativo. Reative-o antes de editar.',
    });
  }
}

export class ImovelNaoEncontrado extends NotFoundException {
  constructor() {
    super({
      codigo: 'IMOVEL_NAO_ENCONTRADO',
      message: 'Imóvel não encontrado.',
    });
  }
}

/** Resposta para o visitante, que não precisa saber se o imóvel existe e está inativo. */
export class ImovelIndisponivel extends NotFoundException {
  constructor() {
    super({
      codigo: 'IMOVEL_INDISPONIVEL',
      message: 'Este imóvel não está mais disponível.',
    });
  }
}
