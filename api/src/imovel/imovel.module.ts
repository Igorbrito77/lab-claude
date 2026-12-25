import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotoModule } from '../foto/foto.module.js';
import { FiltroService } from './filtro.service.js';
import { Imovel } from './imovel.entity.js';
import { ImovelResolver } from './imovel.resolver.js';
import { ImovelService } from './imovel.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Imovel]), FotoModule],
  providers: [ImovelResolver, ImovelService, FiltroService],
  exports: [ImovelService, FiltroService],
})
export class ImovelModule {}
