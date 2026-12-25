import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  type FindOptionsSelect,
  type FindOptionsWhere,
} from 'typeorm';
import { paginar, type Trecho } from '../comum/pagina.js';
import { ordenarFotos } from '../foto/ordenar-fotos.js';
import type { FiltrosImovelInput } from '../imovel/dto/filtros-imovel.input.js';
import { type Escopo, FiltroService } from '../imovel/filtro.service.js';
import { IMOVEIS_POR_PAGINA } from '../imovel/imoveis-por-pagina.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import type { Municipio } from '../imovel/municipio.model.js';
import {
  CAMPOS_PUBLICOS,
  type Anuncio,
  type PaginaDeAnuncios,
} from './anuncio.model.js';

/** Nem do banco saem o complemento e o CEP. O id do dono vem só para `meu` e `proprietario`. */
const COLUNAS: FindOptionsSelect<Imovel> = {
  ...Object.fromEntries(CAMPOS_PUBLICOS.map((campo) => [campo, true])),
  proprietarioId: true,
  // Com limite, o TypeORM só ordena por coluna que também foi pedida.
  criadoEm: true,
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
  async listar(
    filtros: FiltrosImovelInput,
    pagina: number,
  ): Promise<PaginaDeAnuncios> {
    const filtro = await this.filtroService.montar(ANUNCIADOS, filtros);
    return paginar(
      pagina,
      IMOVEIS_POR_PAGINA,
      () => this.imoveis.countBy(filtro),
      (trecho) => this.consultar(filtro, trecho),
    );
  }

  listarMunicipios(): Promise<Municipio[]> {
    return this.filtroService.listarMunicipios(ANUNCIADOS);
  }

  async buscar(id: string): Promise<Anuncio> {
    const [anuncio] = await this.consultar({ id });
    if (!anuncio) throw new ImovelIndisponivel();
    return anuncio;
  }

  private async consultar(
    filtro: FindOptionsWhere<Imovel>,
    trecho?: Trecho,
  ): Promise<Anuncio[]> {
    return ordenarFotos(
      await this.imoveis.find({
        select: COLUNAS,
        where: { ...filtro, ativo: true },
        relations: { fotos: true },
        order: { criadoEm: 'DESC', id: 'DESC' },
        ...trecho,
      }),
    );
  }
}
