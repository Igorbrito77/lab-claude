import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'Município com imóvel em uma listagem' })
export class Municipio {
  @Field(() => String)
  cidade!: string;

  @Field(() => String)
  uf!: string;

  @Field(() => [String], {
    description: 'Só os que têm imóvel na listagem, em ordem alfabética',
  })
  bairros!: string[];
}
