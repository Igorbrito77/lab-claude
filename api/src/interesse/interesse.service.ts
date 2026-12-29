import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository, type SelectQueryBuilder } from 'typeorm';
import { paginar } from '../comum/pagina.js';
import { contendo, normalizadoNoBanco } from '../comum/texto.js';
import { violaUnicidade } from '../database/erros.js';
import { ordenarFotos } from '../foto/ordenar-fotos.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { CANDIDATOS_POR_PAGINA } from './candidatos-por-pagina.js';
import type { CandidatosArgs } from './dto/candidatos.args.js';
import type { DadosInteresseInput } from './dto/dados-interesse.input.js';
import type { FiltrosCandidatosInput } from './dto/filtros-candidatos.input.js';
import {
  CAMPOS_DA_OPCAO,
  type ImovelComCandidatos,
} from './imovel-com-candidatos.model.js';
import { Interesse, UQ_IMOVEL_EMAIL } from './interesse.entity.js';
import {
  InteresseNoProprioImovel,
  InteresseRepetido,
} from './interesse.erros.js';
import type { PaginaDeCandidatos } from './pagina-de-candidatos.model.js';
import type { QuantidadeDeCandidatos } from './quantidade-de-candidatos.model.js';

@Injectable()
export class InteresseService {
  constructor(
    @InjectRepository(Interesse)
    private readonly interesses: Repository<Interesse>,
  ) {}

  /**
   * `logadoId` é a conta logada, se houver: ela não aluga o próprio imóvel (RN36) e fica no pedido, para o
   * dono poder conversar com ela.
   */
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
        contaId: logadoId ?? null,
      });
    });
  }

  /**
   * Os de todos os imóveis do dono, ativos e inativos. A `visita` congela a lista: mostrar uma página marca
   * os candidatos dela como vistos, e sem isso eles sairiam de "Só novos" e deslocariam as outras páginas.
   */
  async listar(
    donoId: string,
    filtros: FiltrosCandidatosInput,
    { pagina, pedido, visita: emCurso }: CandidatosArgs,
  ): Promise<PaginaDeCandidatos> {
    const visita = emCurso ?? (await this.agora());
    const consulta = this.filtrar(donoId, filtros, visita);
    const resultado = await paginar(
      pedido ? await this.localizar(consulta, pedido) : pagina,
      CANDIDATOS_POR_PAGINA,
      () => consulta.getCount(),
      ({ skip, take }) =>
        consulta
          .leftJoinAndSelect('imovel.fotos', 'foto')
          .orderBy('interesse.criadoEm', 'DESC')
          .addOrderBy('interesse.id', 'DESC')
          .skip(skip)
          .take(take)
          .getMany(),
    );
    ordenarFotos(resultado.itens.map(({ imovel }) => imovel!));
    for (const candidato of resultado.itens) {
      const { lidoEm } = candidato;
      candidato.novo = lidoEm === null || lidoEm >= visita;
    }
    return { ...resultado, visita };
  }

  private filtrar(
    donoId: string,
    { imovelId, soNovos, busca }: FiltrosCandidatosInput,
    visita: Date,
  ): SelectQueryBuilder<Interesse> {
    const consulta = this.interesses
      .createQueryBuilder('interesse')
      .innerJoinAndSelect('interesse.imovel', 'imovel')
      .where('imovel.proprietarioId = :donoId', { donoId })
      .andWhere('interesse.criadoEm <= :visita', { visita });
    if (imovelId) {
      consulta.andWhere('interesse.imovelId = :imovelId', { imovelId });
    }
    if (soNovos) {
      consulta.andWhere(
        '(interesse.lidoEm IS NULL OR interesse.lidoEm >= :visita)',
      );
    }
    if (busca) {
      const [nome, email, procurado] = [
        'interesse.nome',
        'interesse.email',
        ':busca',
      ].map(normalizadoNoBanco);
      consulta.andWhere(
        `(${nome} LIKE ${procurado} OR ${email} LIKE ${procurado})`,
        { busca: contendo(busca) },
      );
    }
    return consulta;
  }

  /** A página do pedido na consulta. O de outro dono, o que não existe e o que ela não traz dão a primeira. */
  private async localizar(
    consulta: SelectQueryBuilder<Interesse>,
    pedido: string,
  ): Promise<number> {
    const encontrado =
      isUUID(pedido) &&
      (await consulta
        .clone()
        .andWhere('interesse.id = :pedido', { pedido })
        .getExists());
    if (!encontrado) return 1;
    // Comparado no banco: o Date do JavaScript perderia os microssegundos.
    const posicao = await consulta
      .clone()
      .andWhere(
        `(interesse.criadoEm, interesse.id) >=
          (SELECT alvo.criado_em, alvo.id FROM interesse alvo WHERE alvo.id = :pedido)`,
        { pedido },
      )
      .getCount();
    return Math.ceil(posicao / CANDIDATOS_POR_PAGINA);
  }

  /** A hora do banco, a mesma que grava `criadoEm` e `lidoEm`. */
  private async agora(): Promise<Date> {
    const [{ agora }] = await this.interesses.manager.query<{ agora: Date }[]>(
      'SELECT now() AS agora',
    );
    return agora;
  }

  /** Só os imóveis do dono que têm ao menos um candidato, ativos e inativos. */
  listarImoveis(donoId: string): Promise<ImovelComCandidatos[]> {
    const comCandidato = this.interesses
      .createQueryBuilder('interesse')
      .select('1')
      .where('interesse.imovelId = imovel.id');
    return this.interesses.manager
      .createQueryBuilder(Imovel, 'imovel')
      .select(CAMPOS_DA_OPCAO.map((campo) => `imovel.${campo}`))
      .where('imovel.proprietarioId = :donoId', { donoId })
      .andWhere(`EXISTS (${comCandidato.getQuery()})`)
      .orderBy('imovel.criadoEm', 'DESC')
      .addOrderBy('imovel.id', 'DESC')
      .getMany();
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
