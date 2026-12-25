import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'Quantos candidatos um imóvel tem' })
export class QuantidadeDeCandidatos {
  @Field(() => ID)
  imovelId!: string;

  @Field(() => Int)
  total!: number;

  @Field(() => Int, { description: 'Os que o dono ainda não viu' })
  novos!: number;
}
