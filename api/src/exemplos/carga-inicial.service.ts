import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { FotoService } from '../foto/foto.service.js';
import { montarEnderecoChave } from '../imovel/endereco-chave.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelService } from '../imovel/imovel.service.js';
import { Interesse } from '../interesse/interesse.entity.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { gerarHash } from '../proprietario/senha.js';
import { MARINA } from './marina.js';
import { PANCHO } from './pancho.js';
import type {
  ImovelDeExemplo,
  ProprietarioDeExemplo,
} from './proprietario-de-exemplo.js';
import { TOBIAS } from './tobias.js';

export const PROPRIETARIOS_DE_EXEMPLO = [PANCHO, MARINA, TOBIAS];

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

/**
 * Cria os proprietários de exemplo, com imóveis e candidatos. Chamada só no main.ts, por onde os testes
 * não passam, para o banco de teste ficar limpo.
 */
@Injectable()
export class CargaInicialService {
  private readonly logger = new Logger(CargaInicialService.name);
  private readonly pasta = resolve('exemplos/fotos');

  constructor(
    private readonly banco: DataSource,
    private readonly imovelService: ImovelService,
    private readonly fotoService: FotoService,
  ) {}

  /** Cada um por si: um proprietário acrescentado aqui chega também a quem já tem os outros (RN24 da 008). */
  async executar(senha: string | undefined): Promise<void> {
    const maisAntigo = await this.cadastroMaisAntigo();
    for (const exemplo of PROPRIETARIOS_DE_EXEMPLO) {
      await this.criarSeFaltar(exemplo, senha, maisAntigo);
    }
  }

  /** Lido antes de criar qualquer um, para os de exemplo não contarem uns para os outros. */
  private async cadastroMaisAntigo(): Promise<number> {
    const [imovel] = await this.banco.getRepository(Imovel).find({
      select: { id: true, criadoEm: true },
      order: { criadoEm: 'ASC' },
      take: 1,
    });
    return imovel?.criadoEm.getTime() ?? Date.now();
  }

  /** Ter senha é o sinal de que a carga dele já foi feita. Daí em diante nada é tocado (RN34 da 002). */
  private async criarSeFaltar(
    exemplo: ProprietarioDeExemplo,
    senha: string | undefined,
    maisAntigo: number,
  ): Promise<void> {
    const { nome, email, telefone, apresentacao } = exemplo;
    const existente = await this.banco.getRepository(Proprietario).findOne({
      where: { email },
      select: { id: true, senhaHash: true },
    });
    if (existente?.senhaHash) return;
    if (!senha) {
      this.logger.warn(
        `SENHA_PANCHO não definida: os dados de exemplo de ${nome} não foram criados.`,
      );
      return;
    }

    const senhaHash = await gerarHash(senha);
    await this.banco.transaction(async (manager) => {
      const { id } = await manager.save(Proprietario, {
        id: existente?.id,
        nome,
        email,
        telefone,
        apresentacao,
        senhaHash,
      });
      await this.criarImoveis(manager, id, exemplo, maisAntigo);
    });
    this.logger.log(`Dados de exemplo de ${nome} criados.`);
  }

  private async criarImoveis(
    manager: EntityManager,
    donoId: string,
    { imoveis, diasDeCadastro }: ProprietarioDeExemplo,
    maisAntigo: number,
  ): Promise<void> {
    // Atrás de tudo o que já estava na lista, seja de quando for (RN24 da 008).
    const cadastro = diasDeCadastro
      ? maisAntigo - diasDeCadastro * DIA
      : Date.now();
    for (const [indice, exemplo] of imoveis.entries()) {
      const enderecoChave = montarEnderecoChave(exemplo);
      if (await manager.existsBy(Imovel, { enderecoChave })) continue;

      const fotos: string[] = [];
      for (const arquivo of exemplo.fotos) {
        const conteudo = await readFile(join(this.pasta, arquivo));
        const foto = await this.fotoService.guardar(manager, donoId, conteudo);
        fotos.push(foto.id);
      }
      const id = await this.imovelService.gravarNovo(manager, donoId, {
        ...exemplo,
        fotos,
      });
      // Na mesma transação todos teriam a mesma data, e a ordem da listagem seria sorteada.
      await manager.update(
        Imovel,
        { id },
        { criadoEm: new Date(cadastro + indice) },
      );
      await this.criarCandidatos(manager, id, exemplo);
    }
  }

  private async criarCandidatos(
    manager: EntityManager,
    imovelId: string,
    { candidatos = [] }: ImovelDeExemplo,
  ): Promise<void> {
    const agora = Date.now();
    await manager.insert(
      Interesse,
      candidatos.map(({ horasAtras, visto, ...dados }) => {
        const criadoEm = agora - horasAtras * HORA;
        return {
          ...dados,
          imovelId,
          criadoEm: new Date(criadoEm),
          lidoEm: visto ? new Date(criadoEm + HORA) : null,
        };
      }),
    );
  }
}
