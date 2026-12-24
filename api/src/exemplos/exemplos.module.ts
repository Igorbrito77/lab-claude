import { Module } from '@nestjs/common';
import { FotoModule } from '../foto/foto.module.js';
import { ImovelModule } from '../imovel/imovel.module.js';
import { CargaInicialService } from './carga-inicial.service.js';

@Module({
  imports: [ImovelModule, FotoModule],
  providers: [CargaInicialService],
})
export class ExemplosModule {}
