import { Field, InputType } from '@nestjs/graphql';
import {
  Email,
  FORMATO_DO_TELEFONE,
  Telefone,
  TextoObrigatorio,
  TextoOpcional,
} from '../../comum/campos.js';

@InputType()
export class DadosInteresseInput {
  @Field(() => String)
  @TextoObrigatorio(120)
  nome!: string;

  @Field(() => String, { description: FORMATO_DO_TELEFONE })
  @Telefone()
  telefone!: string;

  @Field(() => String)
  @Email()
  email!: string;

  @Field(() => String, { nullable: true })
  @TextoOpcional(1000)
  mensagem?: string | null;
}
