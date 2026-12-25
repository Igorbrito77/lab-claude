import { ArgsType, Field, ID } from '@nestjs/graphql';
import { ArrayMaxSize, IsUUID } from 'class-validator';
import { CANDIDATOS_POR_PAGINA } from '../../interesse/candidatos-por-pagina.js';

@ArgsType()
export class NotificacoesLidasArgs {
  @Field(() => [ID], { description: 'Os de uma página, no máximo 10' })
  @ArrayMaxSize(CANDIDATOS_POR_PAGINA, {
    message: `Marque até ${CANDIDATOS_POR_PAGINA} por vez`,
  })
  @IsUUID('all', { each: true, message: 'Notificação não encontrada' })
  ids!: string[];
}
