import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { FotoService } from '../foto/foto.service.js';
import { montarEnderecoChave } from '../imovel/endereco-chave.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelService } from '../imovel/imovel.service.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { gerarHash } from '../proprietario/senha.js';
import { IMOVEIS_DE_EXEMPLO } from './imoveis-de-exemplo.js';

// O mesmo e-mail está na migration CriaProprietarioESessao, que passa os imóveis antigos para ele.
export const EMAIL_DO_PANCHO = 'pancho@example.com';

/**
 * Cria o Pancho e os imóveis de exemplo. Chamada só no main.ts, por onde os testes não passam, para o
 * banco de teste ficar limpo.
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

  /** Ter senha é o sinal de que a carga já foi feita. Daí em diante nada é tocado (RN34). */
  async executar(senha: string | undefined): Promise<void> {
    const pancho = await this.banco.getRepository(Proprietario).findOne({
      where: { email: EMAIL_DO_PANCHO },
      select: { id: true, senhaHash: true },
    });
    if (pancho?.senhaHash) return;
    if (!senha) {
      this.logger.warn(
        'SENHA_PANCHO não definida: os dados de exemplo não foram criados.',
      );
      return;
    }

    const senhaHash = await gerarHash(senha);
    await this.banco.transaction(async (manager) => {
      const { id } = await manager.save(Proprietario, {
        id: pancho?.id,
        nome: 'Pancho',
        email: EMAIL_DO_PANCHO,
        senhaHash,
      });
      await this.criarImoveis(manager, id);
    });
    this.logger.log('Dados de exemplo criados.');
  }

  private async criarImoveis(
    manager: EntityManager,
    donoId: string,
  ): Promise<void> {
    const agora = Date.now();
    for (const [indice, exemplo] of IMOVEIS_DE_EXEMPLO.entries()) {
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
        { criadoEm: new Date(agora + indice) },
      );
    }
  }
}
