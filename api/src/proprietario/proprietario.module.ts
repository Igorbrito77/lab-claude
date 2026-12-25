import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotoModule } from '../foto/foto.module.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { SessaoModule } from '../sessao/sessao.module.js';
import { Proprietario } from './proprietario.entity.js';
import { ProprietarioResolver } from './proprietario.resolver.js';
import { ProprietarioService } from './proprietario.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Proprietario, Imovel]),
    FotoModule,
    SessaoModule,
  ],
  providers: [ProprietarioResolver, ProprietarioService],
  exports: [ProprietarioService],
})
export class ProprietarioModule {}
