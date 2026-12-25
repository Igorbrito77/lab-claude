import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { Sessao } from './sessao.entity.js';
import { SessaoResolver } from './sessao.resolver.js';
import { SessaoService } from './sessao.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Sessao, Proprietario])],
  providers: [SessaoResolver, SessaoService],
  exports: [SessaoService],
})
export class SessaoModule {}
