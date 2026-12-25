import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImovelModule } from '../imovel/imovel.module.js';
import { SessaoModule } from '../sessao/sessao.module.js';
import { Interesse } from './interesse.entity.js';
import { InteresseResolver } from './interesse.resolver.js';
import { InteresseService } from './interesse.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Interesse]), ImovelModule, SessaoModule],
  providers: [InteresseResolver, InteresseService],
})
export class InteresseModule {}
