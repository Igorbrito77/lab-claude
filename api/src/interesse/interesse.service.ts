import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { violaUnicidade } from '../database/erros.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import type { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { Interesse, UQ_IMOVEL_EMAIL } from './interesse.entity.js';
import {
  InteresseNoProprioImovel,
  InteresseRepetido,
} from './interesse.erros.js';
import type { QuantidadeDeCandidatos } from './quantidade-de-candidatos.model.js';

@Injectable()
export class InteresseService {
  constructor(
    @InjectRepository(Interesse)
    private readonly interesses: Repository<Interesse>,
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

  /** Os de todos os imóveis do dono, ativos e inativos. */
  listar(donoId: string): Promise<Interesse[]> {
    return this.interesses.find({
      where: { imovel: { proprietarioId: donoId } },
      relations: { imovel: { fotos: true } },
      order: {
        criadoEm: 'DESC',
        id: 'DESC',
        imovel: { fotos: { ordem: 'ASC' } },
      },
    });
  }

  /** Só os imóveis do dono que têm ao menos um candidato, ativos e inativos. */
  contarPorImovel(donoId: string): Promise<QuantidadeDeCandidatos[]> {
    return (
      this.interesses
        .createQueryBuilder('interesse')
        .innerJoin('interesse.imovel', 'imovel')
        .select('interesse.imovelId', 'imovelId')
        // O count do Postgres é bigint, que chegaria como texto.
        .addSelect('count(*)::int', 'total')
        .addSelect(
          'count(*) FILTER (WHERE interesse.lidoEm IS NULL)::int',
          'novos',
        )
        .where('imovel.proprietarioId = :donoId', { donoId })
        .groupBy('interesse.imovelId')
        .getRawMany<QuantidadeDeCandidatos>()
    );
  }
}
