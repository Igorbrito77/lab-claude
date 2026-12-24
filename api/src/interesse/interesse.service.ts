import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { ImovelService } from '../imovel/imovel.service.js';
import type { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { Interesse } from './interesse.entity.js';

@Injectable()
export class InteresseService {
  constructor(
    @InjectRepository(Interesse)
    private readonly interesses: Repository<Interesse>,
    private readonly imovelService: ImovelService,
  ) {}

  async registrar(imovelId: string, dados: DadosInteresseInput): Promise<void> {
    await this.interesses.manager.transaction(async (manager) => {
      // A trava impede que o imóvel seja inativado entre a conferência e a gravação (RN25).
      const imovel = await manager.findOne(Imovel, {
        select: { id: true },
        where: { id: imovelId, ativo: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!imovel) throw new ImovelIndisponivel();

      await manager.insert(Interesse, {
        imovelId,
        nome: dados.nome,
        telefone: dados.telefone,
        email: dados.email,
        mensagem: dados.mensagem ?? null,
      });
    });
  }

  /** Vale também para imóvel inativo. */
  async listar(donoId: string, imovelId: string): Promise<Interesse[]> {
    await this.imovelService.buscar(donoId, imovelId);
    return this.interesses.find({
      where: { imovelId },
      order: { criadoEm: 'DESC', id: 'DESC' },
    });
  }
}
