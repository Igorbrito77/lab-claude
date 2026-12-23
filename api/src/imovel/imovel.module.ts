import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Imovel } from './imovel.entity.js';
import { ImovelResolver } from './imovel.resolver.js';
import { ImovelService } from './imovel.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Imovel])],
  providers: [ImovelResolver, ImovelService],
})
export class ImovelModule {}
