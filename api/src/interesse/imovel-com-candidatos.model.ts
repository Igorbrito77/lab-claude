import { ObjectType, PickType } from '@nestjs/graphql';
import { Imovel } from '../imovel/imovel.entity.js';

/** O bastante para reconhecer o imóvel em uma lista de opções. */
export const CAMPOS_DA_OPCAO = [
  'id',
  'tipo',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
  'ativo',
] as const satisfies (keyof Imovel)[];

@ObjectType()
export class ImovelComCandidatos extends PickType(Imovel, CAMPOS_DA_OPCAO) {}
