import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type EntityManager, Repository } from 'typeorm';
import { DadosInvalidos } from '../comum/validacao.js';
import { reconhecerFoto } from './assinatura.js';
import { Foto } from './foto.entity.js';
import { FotoInvalida, FotoNaoEncontrada } from './foto.erros.js';

@Injectable()
export class FotoService {
  private readonly pasta = resolve(process.env.PASTA_FOTOS ?? 'arquivos/fotos');

  constructor(
    @InjectRepository(Foto) private readonly fotos: Repository<Foto>,
  ) {}

  /** Recebe uma foto do proprietário. Ela só aparece para alguém depois de entrar em um imóvel. */
  async receber(donoId: string, conteudo?: Buffer): Promise<Foto> {
    await this.apagarEsquecidas();
    return this.guardar(this.fotos.manager, donoId, conteudo);
  }

  async guardar(
    manager: EntityManager,
    donoId: string,
    conteudo?: Buffer,
  ): Promise<Foto> {
    const tipo = conteudo && reconhecerFoto(conteudo);
    if (!tipo) throw new FotoInvalida('Use uma foto em JPEG, PNG ou WebP.');

    const foto = manager.create(Foto, {
      id: randomUUID(),
      proprietarioId: donoId,
      tipo,
    });
    await mkdir(this.pasta, { recursive: true });
    await writeFile(this.caminho(foto.id), conteudo);
    await manager.insert(Foto, foto);
    return foto;
  }

  async abrir(id: string): Promise<{ tipo: string; arquivo: ReadStream }> {
    const foto = await this.fotos.findOneBy({ id });
    if (!foto) throw new FotoNaoEncontrada();
    const caminho = this.caminho(id);
    await access(caminho).catch(() => {
      throw new FotoNaoEncontrada();
    });
    return { tipo: foto.tipo, arquivo: createReadStream(caminho) };
  }

  /**
   * Deixa o imóvel só com as fotos informadas, na ordem informada. Precisa rodar na transação que
   * grava o imóvel: se uma foto for recusada, nada muda. A foto retirada fica sem imóvel e é apagada
   * depois.
   */
  async associar(
    manager: EntityManager,
    donoId: string,
    imovelId: string,
    ids: string[],
  ): Promise<void> {
    const { affected: retiradas } = await manager.update(
      Foto,
      { imovelId },
      { imovelId: null, ordem: null },
    );
    // Só o imóvel anterior às fotos, que nunca teve nenhuma, pode continuar sem (RN14).
    if (!ids.length && retiradas) throw semFoto();

    for (const [ordem, id] of ids.entries()) {
      const { affected } = await manager.update(
        Foto,
        { id, proprietarioId: donoId, imovelId: IsNull() },
        { imovelId, ordem },
      );
      if (!affected) {
        throw new DadosInvalidos([
          {
            campo: 'fotos',
            mensagem: 'Uma das fotos não está mais disponível. Envie de novo.',
          },
        ]);
      }
    }
  }

  /** Apaga as que ficaram sem imóvel, por desistência do cadastro ou retirada na edição. */
  private async apagarEsquecidas(): Promise<void> {
    const { raw } = await this.fotos
      .createQueryBuilder()
      .delete()
      .where('imovel_id IS NULL')
      .andWhere("criada_em < now() - interval '24 hours'")
      .returning('id')
      .execute();
    await Promise.all(
      (raw as Pick<Foto, 'id'>[]).map(({ id }) =>
        rm(this.caminho(id), { force: true }),
      ),
    );
  }

  private caminho(id: string): string {
    return join(this.pasta, id);
  }
}

export function semFoto(): DadosInvalidos {
  return new DadosInvalidos([
    { campo: 'fotos', mensagem: 'Inclua ao menos uma foto' },
  ]);
}
