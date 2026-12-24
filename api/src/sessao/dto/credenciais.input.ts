import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, MaxLength } from 'class-validator';
import { TextoObrigatorio } from '../../comum/campos.js';

@InputType()
export class CredenciaisInput {
  @Field(() => String)
  @TextoObrigatorio(254)
  email!: string;

  // A senha não é aparada: espaço nas pontas faz parte dela.
  @Field(() => String)
  @IsNotEmpty({ message: 'Campo obrigatório' })
  @MaxLength(200, { message: 'Use até 200 caracteres' })
  senha!: string;
}
