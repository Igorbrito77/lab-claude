import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsDate, IsOptional, MaxLength } from 'class-validator';
import { PaginaArgs } from '../../comum/pagina.js';

@ArgsType()
export class CandidatosArgs extends PaginaArgs {
  @Field(() => Date, {
    nullable: true,
    description:
      'A que veio na primeira resposta. Mantém os mesmos novos e deixa de fora quem chegou depois',
  })
  @IsOptional()
  @IsDate({ message: 'Informe uma data válida' })
  visita?: Date | null;

  @Field(() => ID, {
    nullable: true,
    description:
      'Id de um candidato: devolve a página em que ele está, no lugar de `pagina`. Se não for encontrado, a primeira',
  })
  @IsOptional()
  @MaxLength(36, { message: 'Use até 36 caracteres' })
  pedido?: string | null;
}
