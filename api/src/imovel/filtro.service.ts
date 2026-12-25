import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  type FindOperator,
  type FindOptionsWhere,
  Repository,
} from 'typeorm';
import { normalizar } from '../comum/texto.js';
import type { FiltrosImovelInput } from './dto/filtros-imovel.input.js';
import { Imovel } from './imovel.entity.js';
import type { Municipio } from './municipio.model.js';

/** Os imóveis que a listagem pode mostrar, antes de qualquer filtro. */
export type Escopo =
  { ativo: true } | { ativo: boolean; proprietarioId: string };

/** Como foi escrito no cadastro. */
type Lugar = Pick<Imovel, 'uf' | 'cidade' | 'bairro'>;

/** Filtros das listagens (spec 005), iguais para a pública e a do dono. */
@Injectable()
export class FiltroService {
  constructor(
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
  ) {}

  /** Condição da consulta: o escopo e, dentro dele, só o que atende a todos os filtros. */
  async montar(
    escopo: Escopo,
    filtros: FiltrosImovelInput,
  ): Promise<FindOptionsWhere<Imovel>> {
    const { tipo, quartosMinimo } = filtros;
    return {
      ...(await this.noLugar(escopo, filtros)),
      ...(tipo && { tipo }),
      // No banco, a comparação com nulo já deixa de fora quem não informou quartos (RN09).
      ...(typeof quartosMinimo === 'number' && {
        quartos: MoreThanOrEqual(quartosMinimo),
      }),
      ...naFaixa(filtros),
      // Por último, para nenhum filtro alcançar imóvel de fora do escopo.
      ...escopo,
    };
  }

  /** Municípios e bairros que têm imóvel no escopo. Grafias do mesmo lugar viram uma só (RN07). */
  async listarMunicipios(escopo: Escopo): Promise<Municipio[]> {
    const municipios = new Map<
      string,
      Omit<Municipio, 'bairros'> & { bairros: Map<string, string> }
    >();
    // Os lugares vêm do imóvel mais recente ao antigo: vale a primeira grafia de cada um.
    for (const { uf, cidade, bairro } of await this.lugares(escopo)) {
      const chave = `${uf}/${normalizar(cidade)}`;
      const municipio = municipios.get(chave) ?? {
        cidade,
        uf,
        bairros: new Map<string, string>(),
      };
      municipios.set(chave, municipio);
      const chaveDoBairro = normalizar(bairro);
      if (!municipio.bairros.has(chaveDoBairro)) {
        municipio.bairros.set(chaveDoBairro, bairro);
      }
    }
    return [...municipios.values()]
      .map(({ bairros, ...municipio }) => ({
        ...municipio,
        bairros: [...bairros.values()].sort(emOrdemAlfabetica),
      }))
      .sort(
        (a, b) =>
          emOrdemAlfabetica(a.cidade, b.cidade) ||
          emOrdemAlfabetica(a.uf, b.uf),
      );
  }

  /** Troca o lugar pedido por todas as grafias dele que existem no escopo. */
  private async noLugar(
    escopo: Escopo,
    { cidade, uf, bairro }: FiltrosImovelInput,
  ): Promise<FindOptionsWhere<Imovel>> {
    if (!cidade || !uf) return {};
    const lugares = (await this.lugares(escopo)).filter(
      (lugar) =>
        lugar.uf === uf &&
        normalizar(lugar.cidade) === normalizar(cidade) &&
        (!bairro || normalizar(lugar.bairro) === normalizar(bairro)),
    );
    return {
      uf,
      cidade: In(semRepetir(lugares.map((lugar) => lugar.cidade))),
      ...(bairro && {
        bairro: In(semRepetir(lugares.map((lugar) => lugar.bairro))),
      }),
    };
  }

  private lugares(escopo: Escopo): Promise<Lugar[]> {
    return this.imoveis
      .createQueryBuilder('imovel')
      .select('imovel.uf', 'uf')
      .addSelect('imovel.cidade', 'cidade')
      .addSelect('imovel.bairro', 'bairro')
      .addSelect('MAX(imovel.criadoEm)', 'mais_recente')
      .where(escopo)
      .groupBy('imovel.uf')
      .addGroupBy('imovel.cidade')
      .addGroupBy('imovel.bairro')
      .orderBy('mais_recente', 'DESC')
      .getRawMany<Lugar>();
  }
}

/** Os preços seguem como texto: quem compara é o Postgres, como `numeric`. */
function naFaixa({ precoMinimo, precoMaximo }: FiltrosImovelInput): {
  valorAluguel?: FindOperator<string>;
} {
  if (precoMinimo && precoMaximo) {
    return { valorAluguel: Between(precoMinimo, precoMaximo) };
  }
  if (precoMinimo) return { valorAluguel: MoreThanOrEqual(precoMinimo) };
  if (precoMaximo) return { valorAluguel: LessThanOrEqual(precoMaximo) };
  return {};
}

const semRepetir = (textos: string[]) => [...new Set(textos)];
const emOrdemAlfabetica = (a: string, b: string) => a.localeCompare(b, 'pt-BR');
