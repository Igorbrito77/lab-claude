import { Field, ID, ObjectType } from '@nestjs/graphql';
import { TipoImovel } from '../imovel/tipo-imovel.enum.js';

/** Não tem tabela própria: cada interesse gravado é uma notificação para o dono do imóvel. */
@ObjectType({ description: 'Aviso de que alguém quer alugar um imóvel' })
export class Notificacao {
  @Field(() => ID, { description: 'O mesmo id do candidato' })
  id!: string;

  @Field(() => ID)
  imovelId!: string;

  @Field(() => String, { description: 'Nome do candidato' })
  nome!: string;

  @Field(() => TipoImovel)
  tipo!: TipoImovel;

  @Field(() => String, { description: 'Bairro do imóvel' })
  bairro!: string;

  @Field(() => Date)
  criadaEm!: Date;

  @Field(() => Boolean)
  lida!: boolean;
}
