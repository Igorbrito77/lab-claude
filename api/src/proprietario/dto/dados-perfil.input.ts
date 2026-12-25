import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsUUID } from 'class-validator';
import {
  FORMATO_DO_TELEFONE,
  TelefoneOpcional,
  TextoObrigatorio,
  TextoOpcional,
} from '../../comum/campos.js';

@InputType()
export class DadosPerfilInput {
  @Field(() => String)
  @TextoObrigatorio(120)
  nome!: string;

  @Field(() => String, { nullable: true, description: FORMATO_DO_TELEFONE })
  @TelefoneOpcional()
  telefone?: string | null;

  @Field(() => String, { nullable: true })
  @TextoOpcional(1000)
  apresentacao?: string | null;

  @Field(() => ID, {
    nullable: true,
    description: 'Envie o arquivo antes, em POST /fotos',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Foto inválida' })
  foto?: string | null;
}
