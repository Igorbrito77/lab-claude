import { escreverEndereco, nomearImovel } from '../comum/imovel';
import { normalizar } from '../comum/texto';
import { Candidato, ImovelDoCandidato } from './candidatos.query';

/** Vazio e falso são "todos". */
export interface FiltrosDeCandidatos {
  /** Id do imóvel. */
  imovel: string;
  soNovos: boolean;
  /** Parte do nome ou do e-mail, como a pessoa digitou. */
  busca: string;
}

/** Só os que atendem a todos os filtros, na mesma ordem. */
export function filtrarCandidatos(
  candidatos: readonly Candidato[],
  { imovel, soNovos, busca }: FiltrosDeCandidatos,
): Candidato[] {
  const procurado = normalizar(busca);
  return candidatos.filter(
    (candidato) =>
      (!imovel || candidato.imovel.id === imovel) &&
      (!soNovos || !candidato.lido) &&
      [candidato.nome, candidato.email].some((texto) => normalizar(texto).includes(procurado)),
  );
}

/** Imóveis que têm candidato, em ordem alfabética. */
export function listarImoveis(candidatos: readonly Candidato[]): ImovelDoCandidato[] {
  const imoveis = new Map(candidatos.map(({ imovel }) => [imovel.id, imovel]));
  return [...imoveis.values()].sort((a, b) =>
    descreverOpcao(a).localeCompare(descreverOpcao(b), 'pt-BR', { numeric: true }),
  );
}

/** O endereço diferencia dois imóveis do mesmo tipo no mesmo bairro, e a cidade, dois centros. */
export function descreverOpcao(imovel: ImovelDoCandidato): string {
  const { cidade, uf, ativo } = imovel;
  const lugar = `${nomearImovel(imovel)} · ${escreverEndereco(imovel)}, ${cidade}/${uf}`;
  return ativo ? lugar : `${lugar} (inativo)`;
}
