import { Field, InputType } from '@nestjs/graphql';
import { TextoObrigatorio } from '../../comum/campos.js';
import { TAMANHO_DA_MENSAGEM } from '../mensagem.entity.js';

@InputType()
export class DadosMensagemInput {
  @Field(() => String)
  @TextoObrigatorio(TAMANHO_DA_MENSAGEM)
  texto!: string;
}
