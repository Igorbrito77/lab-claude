import { TipoImovel } from '../../imoveis/imovel.model';
import { emCentavos, escreverDecimal, lerDecimal } from '../formato';
import { Filtros, soInformados } from './filtros-da-url';

/** O que está nos campos da tela, tudo texto. Vazio é "todos". */
export interface CamposDosFiltros {
  /** "São Paulo/SP" */
  municipio: string;
  bairro: string;
  tipo: TipoImovel | '';
  quartos: string;
  /** Como a pessoa digitou. */
  precoMinimo: string;
  precoMaximo: string;
}

export const CAMPOS_VAZIOS: CamposDosFiltros = {
  municipio: '',
  bairro: '',
  tipo: '',
  quartos: '',
  precoMinimo: '',
  precoMaximo: '',
};

export const nomeDoMunicipio = ({ cidade, uf }: { cidade: string; uf: string }) =>
  `${cidade}/${uf}`;

export function paraCampos(filtros: Filtros): CamposDosFiltros {
  const { cidade, uf, bairro, tipo, quartosMinimo, precoMinimo, precoMaximo } = filtros;
  return {
    municipio: cidade && uf ? nomeDoMunicipio({ cidade, uf }) : '',
    bairro: bairro ?? '',
    tipo: tipo ?? '',
    quartos: quartosMinimo?.toString() ?? '',
    precoMinimo: escreverDecimal(precoMinimo ?? ''),
    precoMaximo: escreverDecimal(precoMaximo ?? ''),
  };
}

/** Enquanto houver preço inválido, valem os preços que já estavam em vigor (RN11 da spec 005). */
export function paraFiltros(campos: CamposDosFiltros, emVigor: Filtros): Filtros {
  // A UF não tem barra, mas o nome da cidade é texto livre no cadastro.
  const barra = campos.municipio.lastIndexOf('/');
  const invalidos =
    problemaDoPreco(campos.precoMinimo) ??
    problemaDoPreco(campos.precoMaximo) ??
    problemaDaFaixa(campos.precoMinimo, campos.precoMaximo);
  const precos = invalidos
    ? emVigor
    : {
        precoMinimo: lerDecimal(campos.precoMinimo) ?? '',
        precoMaximo: lerDecimal(campos.precoMaximo) ?? '',
      };
  return soInformados({
    cidade: campos.municipio.slice(0, Math.max(barra, 0)),
    uf: campos.municipio.slice(barra + 1),
    bairro: campos.municipio && campos.bairro,
    tipo: campos.tipo || undefined,
    quartosMinimo: campos.quartos ? Number(campos.quartos) : undefined,
    precoMinimo: precos.precoMinimo,
    precoMaximo: precos.precoMaximo,
  });
}

/** Motivo para não aceitar o que foi digitado, ou null. Vazio e zero são aceitos. */
export function problemaDoPreco(digitado: string): string | null {
  if (!digitado.trim()) return null;
  const preco = lerDecimal(digitado);
  if (preco === null) return 'Use vírgula para os centavos, como em 1.234,10';
  return preco.split('.')[0].length > 10 ? 'Use até 10 dígitos antes da vírgula' : null;
}

export function problemaDaFaixa(minimo: string, maximo: string): string | null {
  const [menor, maior] = [lerDecimal(minimo), lerDecimal(maximo)];
  return menor && maior && emCentavos(menor) > emCentavos(maior)
    ? 'O máximo não pode ser menor que o mínimo'
    : null;
}
