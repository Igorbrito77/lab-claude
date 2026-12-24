import { ObjectType, PickType } from '@nestjs/graphql';
import { Imovel } from '../imovel/imovel.entity.js';

/**
 * O que o visitante pode ver de um imóvel. Logradouro, número, complemento e CEP ficam de fora de
 * propósito (RN20 da spec 002): só o dono os vê.
 */
export const CAMPOS_PUBLICOS = [
  'id',
  'tipo',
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
