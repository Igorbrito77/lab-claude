import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, Matches } from 'class-validator';
import { TextoObrigatorio, TextoOpcional } from '../../comum/campos.js';

@InputType()
export class DadosInteresseInput {
  @Field(() => String)
  @TextoObrigatorio(120)
  nome!: string;

  @Field(() => String, {
    description: 'DDD e número, com ou sem parênteses, espaço e hífen',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value,
  )
  @Matches(/^\d{10,11}$/, {
    message: 'Informe o telefone com DDD, como (31) 99999-0000',
  })
  telefone!: string;

  @Field(() => String)
  @TextoObrigatorio(254)
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  email!: string;

  @Field(() => String, { nullable: true })
  @TextoOpcional(1000)
  mensagem?: string | null;
}
