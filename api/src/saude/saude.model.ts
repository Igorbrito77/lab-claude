import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'Situação dos serviços da aplicação' })
export class Saude {
  @Field(() => Boolean)
  api!: boolean;

  @Field(() => Boolean)
  banco!: boolean;
}
