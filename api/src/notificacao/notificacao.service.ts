import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { Interesse } from '../interesse/interesse.entity.js';
import type { Notificacao } from './notificacao.model.js';

/** Quantas a lista mostra. As mais antigas continuam nos candidatos de cada imóvel. */
const LIMITE = 20;

/** Toda consulta e gravação leva o `donoId`: ninguém vê nem marca a notificação de outro (RN11). */
@Injectable()
export class NotificacaoService {
  constructor(
    @InjectRepository(Interesse)
    private readonly interesses: Repository<Interesse>,
  ) {}

  /** Inclui as de imóvel inativo. */
  async listar(donoId: string): Promise<Notificacao[]> {
    const interesses = await this.interesses.find({
      select: {
        id: true,
        imovelId: true,
        nome: true,
        criadoEm: true,
        lidoEm: true,
        imovel: { id: true, tipo: true, bairro: true },
      },
      where: { imovel: { proprietarioId: donoId } },
      relations: { imovel: true },
      order: { criadoEm: 'DESC', id: 'DESC' },
      take: LIMITE,
    });
    return interesses.map(
      ({ id, imovelId, nome, criadoEm, lidoEm, imovel }) => ({
        id,
        imovelId,
        nome,
        tipo: imovel!.tipo,
        bairro: imovel!.bairro,
        criadaEm: criadoEm,
        lida: lidoEm !== null,
      }),
    );
  }

  /** Conta todas, e não só as que cabem na lista. */
  contarNaoLidas(donoId: string): Promise<number> {
    return this.interesses.countBy({
      lidoEm: IsNull(),
      imovel: { proprietarioId: donoId },
    });
  }

  /**
   * Devolve quantas continuam não lidas. O dono vai na própria gravação, e id que não é dele é
   * ignorado sem aviso. A já lida mantém a data da primeira leitura.
   */
  async marcarComoLidas(donoId: string, ids: string[]): Promise<number> {
    const imoveisDoDono = this.interesses.manager
      .createQueryBuilder(Imovel, 'imovel')
      .select('imovel.id')
      .where('imovel.proprietario_id = :donoId', { donoId });
    await this.interesses
      .createQueryBuilder()
      .update()
      .set({ lidoEm: () => 'now()' })
      .where({ id: In(ids), lidoEm: IsNull() })
      .andWhere(`imovel_id IN (${imoveisDoDono.getQuery()})`)
      .setParameters(imoveisDoDono.getParameters())
      .execute();
    return this.contarNaoLidas(donoId);
  }
}
