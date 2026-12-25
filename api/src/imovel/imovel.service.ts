import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { paginar } from '../comum/pagina.js';
import { violaUnicidade } from '../database/erros.js';
import { FotoService, semFoto } from '../foto/foto.service.js';
import { ordenarFotos } from '../foto/ordenar-fotos.js';
import type { DadosImovelInput } from './dto/dados-imovel.input.js';
import type { FiltrosImovelInput } from './dto/filtros-imovel.input.js';
import { montarEnderecoChave } from './endereco-chave.js';
import { type Escopo, FiltroService } from './filtro.service.js';
import { IMOVEIS_POR_PAGINA } from './imoveis-por-pagina.js';
import { Imovel, UQ_ENDERECO_CHAVE } from './imovel.entity.js';
import {
  EnderecoDuplicado,
  ImovelInativo,
  ImovelNaoEncontrado,
} from './imovel.erros.js';
import type { Municipio } from './municipio.model.js';
import type { PaginaDeImoveis } from './pagina-de-imoveis.model.js';
import { SituacaoImovel } from './situacao-imovel.enum.js';

/**
 * Imóveis do ponto de vista do dono. Toda consulta e gravação leva o `donoId`: imóvel de outro
 * proprietário recebe a mesma resposta de um imóvel que não existe.
 */
@Injectable()
export class ImovelService {
  constructor(
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
    private readonly fotoService: FotoService,
    private readonly filtroService: FiltroService,
  ) {}

  async listar(
    donoId: string,
    situacao: SituacaoImovel,
    filtros: FiltrosImovelInput,
    pagina: number,
  ): Promise<PaginaDeImoveis> {
    const escopo = doDono(donoId, situacao);
    const where = await this.filtroService.montar(escopo, filtros);
    return paginar(
      pagina,
      IMOVEIS_POR_PAGINA,
      () => this.imoveis.countBy(where),
      async (trecho) =>
        ordenarFotos(
          await this.imoveis.find({
            where,
            relations: { fotos: true },
            order: { criadoEm: 'DESC', id: 'DESC' },
            ...trecho,
          }),
        ),
    );
  }

  /** Municípios e bairros dos imóveis dele na situação pedida. */
  listarMunicipios(
    donoId: string,
    situacao: SituacaoImovel,
  ): Promise<Municipio[]> {
    return this.filtroService.listarMunicipios(doDono(donoId, situacao));
  }

  async buscar(donoId: string, id: string): Promise<Imovel> {
    const imovel = await this.imoveis.findOne({
      where: { id, proprietarioId: donoId },
      relations: { fotos: true },
      order: { fotos: { ordem: 'ASC' } },
    });
    if (!imovel) throw new ImovelNaoEncontrado();
    return imovel;
  }

  async cadastrar(donoId: string, dados: DadosImovelInput): Promise<Imovel> {
    const id = await this.recusandoDuplicado(donoId, dados, (manager) =>
      this.gravarNovo(manager, donoId, dados),
    );
    // Relê do banco para devolver o valor como foi gravado ("1234.1" vira "1234.10").
    return this.buscar(donoId, id);
  }

  /** Grava o imóvel e as fotos dele na transação recebida e devolve o id. */
  async gravarNovo(
    manager: EntityManager,
    donoId: string,
    dados: DadosImovelInput,
  ): Promise<string> {
    if (!dados.fotos.length) throw semFoto();
    const { identifiers } = await manager.insert(Imovel, {
      ...this.paraColunas(dados),
      proprietarioId: donoId,
    });
    const { id } = identifiers[0] as Pick<Imovel, 'id'>;
    await this.fotoService.associar(manager, donoId, id, dados.fotos);
    return id;
  }

  /** Substitui todos os dados do imóvel, inclusive as fotos: opcional não enviado fica vazio. */
  async editar(
    donoId: string,
    id: string,
    dados: DadosImovelInput,
  ): Promise<Imovel> {
    const alterado = await this.recusandoDuplicado(
      donoId,
      dados,
      async (manager) => {
        // Dono e "ativo" vão na própria gravação: se o imóvel for inativado no meio da edição,
        // nada é alterado (RN10). Ela também trava a linha, então duas edições não misturam fotos.
        const { affected } = await manager.update(
          Imovel,
          { id, proprietarioId: donoId, ativo: true },
          this.paraColunas(dados),
        );
        if (!affected) return false;
        await this.fotoService.associar(manager, donoId, id, dados.fotos);
        return true;
      },
    );
    const imovel = await this.buscar(donoId, id);
    if (!alterado) throw new ImovelInativo();
    return imovel;
  }

  /** Repetir a mesma situação não é erro. */
  async mudarSituacao(
    donoId: string,
    id: string,
    situacao: SituacaoImovel,
  ): Promise<Imovel> {
    await this.imoveis.update(
      { id, proprietarioId: donoId },
      { ativo: situacao === SituacaoImovel.ATIVO },
    );
    return this.buscar(donoId, id);
  }

  private paraColunas(dados: DadosImovelInput) {
    return {
      tipo: dados.tipo,
      cep: dados.cep,
      logradouro: dados.logradouro,
      numero: dados.numero,
      complemento: dados.complemento ?? null,
      bairro: dados.bairro,
      cidade: dados.cidade,
      uf: dados.uf,
      valorAluguel: dados.valorAluguel,
      quartos: dados.quartos ?? null,
      areaM2: dados.areaM2 ?? null,
      descricao: dados.descricao ?? null,
      enderecoChave: montarEnderecoChave(dados),
    };
  }

  /**
   * Grava em uma transação: ou vale tudo, ou nada. Quem decide se o endereço é repetido é a
   * restrição única do banco, o que vale também para gravações simultâneas (RN06). Aqui o erro dela só
   * vira a recusa que o dono entende. A situação do existente só é informada se ele for do próprio
   * dono (RN09 da spec 002).
   */
  private async recusandoDuplicado<T>(
    donoId: string,
    dados: DadosImovelInput,
    gravar: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.imoveis.manager.transaction(gravar);
    } catch (erro) {
      if (!violaUnicidade(erro, UQ_ENDERECO_CHAVE)) throw erro;
      const inativoDoDono = await this.imoveis.existsBy({
        enderecoChave: montarEnderecoChave(dados),
        proprietarioId: donoId,
        ativo: false,
      });
      throw new EnderecoDuplicado(inativoDoDono);
    }
  }
}

const doDono = (proprietarioId: string, situacao: SituacaoImovel): Escopo => ({
  proprietarioId,
  ativo: situacao === SituacaoImovel.ATIVO,
});
