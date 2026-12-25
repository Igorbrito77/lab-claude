import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotoModule } from '../foto/foto.module.js';
import { Conversa } from './conversa.entity.js';
import { ConversaResolver } from './conversa.resolver.js';
import { ConversaService } from './conversa.service.js';
import { Mensagem } from './mensagem.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Conversa, Mensagem]), FotoModule],
  providers: [ConversaResolver, ConversaService],
})
export class ConversaModule {}
