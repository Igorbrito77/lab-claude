import { ObjectType } from '@nestjs/graphql';
import { PaginaDe } from '../comum/pagina.js';
import { Imovel } from './imovel.entity.js';

@ObjectType()
export class PaginaDeImoveis extends PaginaDe(Imovel) {}
