import { Field, ObjectType } from '@nestjs/graphql';
import { PaginaDe } from '../comum/pagina.js';
import { Interesse } from './interesse.entity.js';

@ObjectType()
export class PaginaDeCandidatos extends PaginaDe(Interesse) {
  @Field(() => Date, {
    description: 'Quando a consulta começou. Envie nas páginas seguintes',
  })
  visita!: Date;
}
