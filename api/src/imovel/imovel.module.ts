import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotoModule } from '../foto/foto.module.js';
import { Imovel } from './imovel.entity.js';
import { ImovelResolver } from './imovel.resolver.js';
import { ImovelService } from './imovel.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Imovel]), FotoModule],
  providers: [ImovelResolver, ImovelService],
  exports: [ImovelService],
})
export class ImovelModule {}
