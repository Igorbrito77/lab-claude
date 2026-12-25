import { Field, InputType } from '@nestjs/graphql';
import { MaxLength, MinLength } from 'class-validator';
import {
  Email,
  FORMATO_DO_TELEFONE,
  TelefoneOpcional,
  TextoObrigatorio,
} from '../../comum/campos.js';

@InputType()
export class DadosCadastroInput {
  @Field(() => String)
  @TextoObrigatorio(120)
  nome!: string;

  @Field(() => String)
  @Email()
  email!: string;

  // A senha não é aparada: espaço nas pontas faz parte dela.
  @Field(() => String, { description: 'De 8 a 200 caracteres' })
  @MinLength(8, { message: 'Use ao menos 8 caracteres' })
  @MaxLength(200, { message: 'Use até 200 caracteres' })
  senha!: string;

  @Field(() => String, { nullable: true, description: FORMATO_DO_TELEFONE })
  @TelefoneOpcional()
  telefone?: string | null;
}
