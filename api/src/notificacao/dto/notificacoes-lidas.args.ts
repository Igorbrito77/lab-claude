import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@ArgsType()
export class NotificacoesLidasArgs {
  @Field(() => [ID])
  @IsUUID('all', { each: true, message: 'Notificação não encontrada' })
  ids!: string[];
}
