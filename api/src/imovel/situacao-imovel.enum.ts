import { registerEnumType } from '@nestjs/graphql';

export enum SituacaoImovel {
  ATIVO = 'ATIVO',
  INATIVO = 'INATIVO',
}

registerEnumType(SituacaoImovel, { name: 'SituacaoImovel' });
