import { Anuncio, ROTULOS_DE_TIPO } from '../imoveis/imovel.model';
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

/** Texto alternativo da foto. */
export function descreverFoto({ tipo, bairro, cidade, uf }: Anuncio): string {
  return `${ROTULOS_DE_TIPO[tipo]} em ${bairro}, ${cidade}/${uf}`;
}
