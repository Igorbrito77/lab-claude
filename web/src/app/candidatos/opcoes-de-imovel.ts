import { escreverEndereco, nomearImovel } from '../comum/imovel';
import { ImovelComCandidatos } from './candidatos.query';

export interface OpcaoDeImovel {
  id: string;
  rotulo: string;
}

/** Em ordem alfabética, com o número do endereço comparado como número. */
export function montarOpcoes(imoveis: readonly ImovelComCandidatos[]): OpcaoDeImovel[] {
  return imoveis
    .map((imovel) => ({ id: imovel.id, rotulo: descreverOpcao(imovel) }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR', { numeric: true }));
}

/** O endereço diferencia dois imóveis do mesmo tipo no mesmo bairro, e a cidade, dois centros. */
export function descreverOpcao(imovel: ImovelComCandidatos): string {
  const { cidade, uf, ativo } = imovel;
  const lugar = `${nomearImovel(imovel)} · ${escreverEndereco(imovel)}, ${cidade}/${uf}`;
  return ativo ? lugar : `${lugar} (inativo)`;
}
