import { registerEnumType } from '@nestjs/graphql';

export enum TipoImovel {
  CASA = 'CASA',
  APARTAMENTO = 'APARTAMENTO',
  SALA_COMERCIAL = 'SALA_COMERCIAL',
  TERRENO = 'TERRENO',
}

registerEnumType(TipoImovel, { name: 'TipoImovel' });
