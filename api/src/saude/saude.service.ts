import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Saude } from './saude.model.js';

@Injectable()
export class SaudeService {
  private readonly logger = new Logger(SaudeService.name);

  constructor(private readonly dataSource: DataSource) {}

  async verificar(): Promise<Saude> {
    return { api: true, banco: await this.bancoResponde() };
  }

  private async bancoResponde(): Promise<boolean> {
    try {
      await this.dataSource.query('SELECT 1');
      return true;
    } catch (erro) {
      this.logger.error('Banco não respondeu', erro);
      return false;
    }
  }
}
