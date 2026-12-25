import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  type FindOptionsSelect,
  type FindOptionsWhere,
} from 'typeorm';
import type { FiltrosImovelInput } from '../imovel/dto/filtros-imovel.input.js';
import { type Escopo, FiltroService } from '../imovel/filtro.service.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import type { Municipio } from '../imovel/municipio.model.js';
import { CAMPOS_PUBLICOS, type Anuncio } from './anuncio.model.js';

/** Nem do banco saem o complemento e o CEP. O dono vem só para calcular `meu`, e não é exposto. */
const COLUNAS: FindOptionsSelect<Imovel> = {
  ...Object.fromEntries(CAMPOS_PUBLICOS.map((campo) => [campo, true])),
  proprietarioId: true,
  fotos: { id: true, ordem: true },
};

const ANUNCIADOS: Escopo = { ativo: true };

@Injectable()
export class AnuncioService {
  constructor(
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
    private readonly filtroService: FiltroService,
  ) {}

  /** Imóveis ativos de todos os proprietários. */
  async listar(filtros: FiltrosImovelInput): Promise<Anuncio[]> {
    return this.consultar(await this.filtroService.montar(ANUNCIADOS, filtros));
  }

  listarMunicipios(): Promise<Municipio[]> {
    return this.filtroService.listarMunicipios(ANUNCIADOS);
  }

  async buscar(id: string): Promise<Anuncio> {
    const [anuncio] = await this.consultar({ id });
    if (!anuncio) throw new ImovelIndisponivel();
    return anuncio;
  }

  private consultar(filtro: FindOptionsWhere<Imovel>): Promise<Anuncio[]> {
    return this.imoveis.find({
      select: COLUNAS,
      where: { ...filtro, ativo: true },
      relations: { fotos: true },
      order: { criadoEm: 'DESC', id: 'DESC', fotos: { ordem: 'ASC' } },
    });
  }
}
