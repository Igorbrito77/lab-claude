import type { Type } from '@nestjs/common';
import { ArgsType, Field, Int, ObjectType } from '@nestjs/graphql';
import { Min } from 'class-validator';

/** O tamanho não entra aqui de propósito: quem chama não o escolhe (RN18 da spec 008). */
@ArgsType()
export class PaginaArgs {
  @Field(() => Int, {
    defaultValue: 1,
    description: 'A partir de 1. Depois da última, vem a última',
  })
  @Min(1, { message: 'Informe uma página a partir de 1' })
  pagina!: number;
}

export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
  paginas: number;
}

/** Base do tipo de cada lista: `class PaginaDeX extends PaginaDe(X) {}`, com `@ObjectType()`. */
export function PaginaDe<T>(item: Type<T>): Type<Pagina<T>> {
  @ObjectType({ isAbstract: true })
  class PaginaDoItem implements Pagina<T> {
    @Field(() => [item])
    itens!: T[];

    @Field(() => Int, { description: 'De todas as páginas' })
    total!: number;

    @Field(() => Int, {
      description: 'A devolvida, que pode não ser a pedida',
    })
    pagina!: number;

    @Field(() => Int, { description: 'No mínimo 1, mesmo sem nenhum item' })
    paginas!: number;
  }
  return PaginaDoItem;
}

/** Como o TypeORM recebe em `find`. */
export interface Trecho {
  skip: number;
  take: number;
}

/**
 * Conta antes de buscar. Assim a página que não existe mais vira a última, e um número enorme não faz o
 * banco percorrer a tabela à toa.
 */
export async function paginar<T>(
  pedida: number,
  porPagina: number,
  contar: () => Promise<number>,
  buscar: (trecho: Trecho) => Promise<T[]>,
): Promise<Pagina<T>> {
  const total = await contar();
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(pedida, paginas);
  const itens = total
    ? await buscar({ skip: (pagina - 1) * porPagina, take: porPagina })
    : [];
  return { itens, total, pagina, paginas };
}
