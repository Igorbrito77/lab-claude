import { Field, Int, ObjectType, PickType } from '@nestjs/graphql';
import { Perfil } from './perfil.model.js';

/**
 * O que qualquer pessoa vê de quem anuncia. O e-mail fica de fora de propósito (RN18 da spec 006). Só
 * existe dentro de um anúncio: não crie consulta de proprietário.
 */
@ObjectType({ description: 'Quem anuncia o imóvel, como o visitante vê' })
export class PerfilPublico extends PickType(Perfil, [
  'nome',
  'telefone',
  'apresentacao',
  'foto',
] as const) {
  @Field(() => Date, {
    description: 'Cadastro do primeiro imóvel, mesmo que hoje esteja inativo',
  })
  anunciaDesde!: Date;

  @Field(() => Int)
  imoveisAtivos!: number;
}
