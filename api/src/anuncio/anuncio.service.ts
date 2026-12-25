import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  type FindOptionsSelect,
  type FindOptionsWhere,
} from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { CAMPOS_PUBLICOS, type Anuncio } from './anuncio.model.js';

/** Nem do banco saem o complemento e o CEP. O dono vem só para calcular `meu`, e não é exposto. */
const COLUNAS: FindOptionsSelect<Imovel> = {
  ...Object.fromEntries(CAMPOS_PUBLICOS.map((campo) => [campo, true])),
  proprietarioId: true,
  fotos: { id: true, ordem: true },
};

@Injectable()
export class AnuncioService {
  constructor(
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
  ) {}

  /** Imóveis ativos de todos os proprietários. */
  listar(): Promise<Anuncio[]> {
    return this.consultar({});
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
