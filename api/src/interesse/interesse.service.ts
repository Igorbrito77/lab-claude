import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { violaUnicidade } from '../database/erros.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { ImovelService } from '../imovel/imovel.service.js';
import type { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { Interesse, UQ_IMOVEL_EMAIL } from './interesse.entity.js';
import {
  InteresseNoProprioImovel,
  InteresseRepetido,
} from './interesse.erros.js';

@Injectable()
export class InteresseService {
  constructor(
    @InjectRepository(Interesse)
    private readonly interesses: Repository<Interesse>,
    private readonly imovelService: ImovelService,
  ) {}

  /** `logadoId` é o proprietário logado, se houver: ele não aluga o próprio imóvel (RN36). */
  async registrar(
    imovelId: string,
    dados: DadosInteresseInput,
    logadoId?: string,
  ): Promise<void> {
    try {
      await this.gravar(imovelId, dados, logadoId);
    } catch (erro) {
      // Quem decide é a restrição única do banco, o que vale também para envios simultâneos (RN37).
      if (violaUnicidade(erro, UQ_IMOVEL_EMAIL)) throw new InteresseRepetido();
      throw erro;
    }
  }

  private async gravar(
    imovelId: string,
    dados: DadosInteresseInput,
    logadoId?: string,
  ): Promise<void> {
    await this.interesses.manager.transaction(async (manager) => {
      // A trava impede que o imóvel seja inativado entre a conferência e a gravação (RN25).
      const imovel = await manager.findOne(Imovel, {
        select: { id: true, proprietarioId: true },
        where: { id: imovelId, ativo: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!imovel) throw new ImovelIndisponivel();
      if (imovel.proprietarioId === logadoId) {
        throw new InteresseNoProprioImovel();
      }

      await manager.insert(Interesse, {
        imovelId,
        nome: dados.nome,
        telefone: dados.telefone,
        email: dados.email.toLowerCase(),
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
