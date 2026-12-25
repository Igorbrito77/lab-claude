import { Field, ID, Int, ObjectType, PickType } from '@nestjs/graphql';
import { PaginaDe } from '../comum/pagina.js';
import { Foto } from '../foto/foto.entity.js';
import { Imovel } from '../imovel/imovel.entity.js';

/** Sem id, e-mail nem telefone de propósito (RN27 da spec 009). */
@ObjectType({ description: 'A outra pessoa da conversa' })
export class Participante {
  @Field(() => String)
  nome!: string;

  @Field(() => Foto, { nullable: true })
  foto!: Foto | null;
}

/** O que os dois participantes veem do imóvel, mesmo depois de inativado. */
@ObjectType()
export class ImovelDaConversa extends PickType(Imovel, [
  'id',
  'tipo',
  'bairro',
  'cidade',
  'ativo',
] as const) {
  @Field(() => Foto, { nullable: true })
  capa!: Foto | null;
}

@ObjectType()
export class UltimaMensagem {
  @Field(() => String, { description: 'Os 120 primeiros caracteres' })
  trecho!: string;

  @Field(() => Date)
  criadaEm!: Date;

  @Field(() => Boolean, { description: 'Se quem consulta é quem a enviou' })
  minha!: boolean;
}

/** A conversa como um dos participantes a vê. */
@ObjectType('Conversa')
export class ConversaDoParticipante {
  @Field(() => ID)
  id!: string;

  @Field(() => Participante)
  outro!: Participante;

  @Field(() => ImovelDaConversa)
  imovel!: ImovelDaConversa;

  @Field(() => UltimaMensagem)
  ultimaMensagem!: UltimaMensagem;

  @Field(() => Int, {
    description: 'As que o outro enviou e quem consulta ainda não viu',
  })
  naoLidas!: number;
}

@ObjectType()
export class PaginaDeConversas extends PaginaDe(ConversaDoParticipante) {}
