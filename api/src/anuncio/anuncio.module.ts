import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelModule } from '../imovel/imovel.module.js';
import { ProprietarioModule } from '../proprietario/proprietario.module.js';
import { SessaoModule } from '../sessao/sessao.module.js';
import { AnuncioResolver } from './anuncio.resolver.js';
import { AnuncioService } from './anuncio.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Imovel]),
    ImovelModule,
    ProprietarioModule,
    SessaoModule,
  ],
  providers: [AnuncioResolver, AnuncioService],
})
export class AnuncioModule {}
