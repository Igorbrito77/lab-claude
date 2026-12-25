import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotoController } from './foto.controller.js';
import { Foto } from './foto.entity.js';
import { FotoService } from './foto.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Foto])],
  controllers: [FotoController],
  providers: [FotoService],
  exports: [FotoService],
})
export class FotoModule {}
