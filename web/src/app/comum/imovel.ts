import { Anuncio, Imovel, ROTULOS_DE_TIPO } from '../imoveis/imovel.model';
import { formatarDecimal } from './formato';

/** Imagem de `web/public/`, para o imóvel sem foto. */
export const FOTO_PADRAO = '/sem-foto.svg';

/** "2 quartos · 72,5 m²", só com o que foi informado. */
export function resumirMedidas({ quartos, areaM2 }: Anuncio): string {
  const partes = [];
  if (quartos !== null) partes.push(quartos === 1 ? '1 quarto' : `${quartos} quartos`);
  if (areaM2) partes.push(`${formatarDecimal(areaM2)} m²`);
  return partes.join(' · ');
}

/** "Casa em Campeche" */
export function nomearImovel({ tipo, bairro }: Pick<Anuncio, 'tipo' | 'bairro'>): string {
  return `${ROTULOS_DE_TIPO[tipo]} em ${bairro}`;
}

/** "Rua das Gaivotas, 10, Apto 2". O complemento só o dono vê. */
export function escreverEndereco({
  logradouro,
  numero,
  complemento,
}: Pick<Imovel, 'logradouro' | 'numero' | 'complemento'>): string {
  return [logradouro, numero, complemento].filter(Boolean).join(', ');
}

/** Texto alternativo da foto. */
export function descreverFoto(imovel: Anuncio): string {
  return `${nomearImovel(imovel)}, ${imovel.cidade}/${imovel.uf}`;
}
