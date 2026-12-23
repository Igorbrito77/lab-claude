import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { violaUnicidade } from '../database/erros.js';
import type { DadosImovelInput } from './dto/dados-imovel.input.js';
import { montarEnderecoChave } from './endereco-chave.js';
import { Imovel, UQ_ENDERECO_CHAVE } from './imovel.entity.js';
import { EnderecoDuplicado, ImovelNaoEncontrado } from './imovel.erros.js';
import { SituacaoImovel } from './situacao-imovel.enum.js';

@Injectable()
export class ImovelService {
  constructor(
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
  ) {}

  listar(situacao: SituacaoImovel): Promise<Imovel[]> {
    return this.imoveis.find({
      where: { ativo: situacao === SituacaoImovel.ATIVO },
      order: { criadoEm: 'DESC', id: 'DESC' },
    });
  }

  async buscar(id: string): Promise<Imovel> {
    const imovel = await this.imoveis.findOneBy({ id });
    if (!imovel) throw new ImovelNaoEncontrado();
    return imovel;
  }

  async cadastrar(dados: DadosImovelInput): Promise<Imovel> {
    const colunas = this.paraColunas(dados);
    const { identifiers } = await this.recusandoDuplicado(
      colunas.enderecoChave,
      () => this.imoveis.insert(colunas),
    );
    // Relê do banco para devolver o valor como foi gravado ("1234.1" vira "1234.10").
    return this.buscar((identifiers[0] as Pick<Imovel, 'id'>).id);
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
   * Quem decide se o endereço é repetido é a restrição única do banco, o que vale também para
   * gravações simultâneas (RN06). Aqui o erro dela só vira a recusa que o dono entende.
   */
  private async recusandoDuplicado<T>(
    enderecoChave: string,
    gravar: () => Promise<T>,
  ): Promise<T> {
    try {
      return await gravar();
    } catch (erro) {
      if (!violaUnicidade(erro, UQ_ENDERECO_CHAVE)) throw erro;
      const existente = await this.imoveis.findOneBy({ enderecoChave });
      throw new EnderecoDuplicado(existente?.ativo === false);
    }
  }
}
