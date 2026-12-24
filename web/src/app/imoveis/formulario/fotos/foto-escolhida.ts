import { Foto } from '../../imovel.model';

/** Uma foto no formulário: já gravada no imóvel ou recém-escolhida no computador. */
export interface FotoEscolhida {
  /** Nulo até o arquivo ser enviado para a API. */
  id: string | null;
  /** Endereço para mostrar a miniatura. */
  url: string;
  arquivo: File | null;
  /** Por que o arquivo foi recusado, pela tela ou pela API. */
  erro: string;
}

export const MAXIMO_DE_FOTOS = 10;
export const FORMATOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO_EM_MB = 5;

export function fotoGravada({ id, url }: Foto): FotoEscolhida {
  return { id, url, arquivo: null, erro: '' };
}

/** Só antecipa o aviso: o navegador deduz o tipo pela extensão, e a API confere o conteúdo. */
export function fotoNova(arquivo: File): FotoEscolhida {
  let erro = '';
  if (!FORMATOS_DE_FOTO.includes(arquivo.type)) erro = 'Use uma foto em JPEG, PNG ou WebP.';
  else if (arquivo.size > TAMANHO_MAXIMO_EM_MB * 1024 * 1024) {
    erro = `Use uma foto de até ${TAMANHO_MAXIMO_EM_MB} MB.`;
  }
  return { id: null, url: URL.createObjectURL(arquivo), arquivo, erro };
}
