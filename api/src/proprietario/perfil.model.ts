import { Field, ObjectType } from '@nestjs/graphql';
import { Foto } from '../foto/foto.entity.js';

@ObjectType({ description: 'Dados do proprietário logado, como só ele vê' })
export class Perfil {
  @Field(() => String)
  nome!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String, {
    nullable: true,
    description: 'DDD e número, só dígitos',
  })
  telefone!: string | null;

  @Field(() => String, { nullable: true })
  apresentacao!: string | null;

  @Field(() => Foto, { nullable: true })
  foto!: Foto | null;
}
