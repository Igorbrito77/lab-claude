import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Interesse } from '../interesse/interesse.entity.js';
import { NotificacaoResolver } from './notificacao.resolver.js';
import { NotificacaoService } from './notificacao.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Interesse])],
  providers: [NotificacaoResolver, NotificacaoService],
})
export class NotificacaoModule {}
