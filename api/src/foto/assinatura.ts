export type TipoDeFoto = 'image/jpeg' | 'image/png' | 'image/webp';

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Reconhece o formato pelos primeiros bytes, sem confiar no nome nem no tipo que o navegador informa.
 * Não confere o resto do arquivo: uma imagem corrompida com começo válido passa.
 */
export function reconhecerFoto(conteudo: Buffer): TipoDeFoto | null {
  if (comecaCom(conteudo, JPEG)) return 'image/jpeg';
  if (comecaCom(conteudo, PNG)) return 'image/png';
  const riff = conteudo.toString('latin1', 0, 4);
  const formato = conteudo.toString('latin1', 8, 12);
  return riff === 'RIFF' && formato === 'WEBP' ? 'image/webp' : null;
}

function comecaCom(conteudo: Buffer, assinatura: Buffer): boolean {
  return conteudo.subarray(0, assinatura.length).equals(assinatura);
}
