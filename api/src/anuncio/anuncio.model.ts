import { ObjectType, PickType } from '@nestjs/graphql';
import { PaginaDe } from '../comum/pagina.js';
import { Imovel } from '../imovel/imovel.entity.js';

/**
 * O que o visitante pode ver de um imóvel. Complemento e CEP ficam de fora de propósito (RN17 da spec
 * 004): só o dono os vê.
 */
export const CAMPOS_PUBLICOS = [
  'id',
  'tipo',
  'logradouro',
  'numero',
  'bairro',
  'cidade',
  'uf',
  'valorAluguel',
  'quartos',
  'areaM2',
  'descricao',
  'fotos',
] as const satisfies (keyof Imovel)[];

@ObjectType({ description: 'Imóvel ativo, como o visitante vê' })
export class Anuncio extends PickType(Imovel, CAMPOS_PUBLICOS) {}

@ObjectType()
export class PaginaDeAnuncios extends PaginaDe(Anuncio) {}
