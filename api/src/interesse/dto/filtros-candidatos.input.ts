import { Field, ID, InputType } from '@nestjs/graphql';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { TextoOpcional } from '../../comum/campos.js';

/** Só vem candidato que atende a todos os informados. */
@InputType()
export class FiltrosCandidatosInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID('all', { message: 'Imóvel não encontrado' })
  imovelId?: string | null;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean({ message: 'Informe verdadeiro ou falso' })
  soNovos?: boolean | null;

  @Field(() => String, {
    nullable: true,
    description: 'Parte do nome ou do e-mail, sem diferenciar acentos',
  })
  @TextoOpcional(254)
  busca?: string | null;
}
