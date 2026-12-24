import { reconhecerFoto } from './assinatura.js';

const bytes = (...valores: number[]) => Buffer.from(valores);

describe('reconhecerFoto', () => {
  it.each([
    ['image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0)],
    ['image/png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0)],
    ['image/webp', Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 ', 'latin1')],
  ])('reconhece %s', (tipo, conteudo) => {
    expect(reconhecerFoto(conteudo)).toBe(tipo);
  });

  it.each([
    ['vazio', Buffer.alloc(0)],
    ['texto', Buffer.from('isto não é uma foto')],
    ['GIF', Buffer.from('GIF89a')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['áudio WAV, que também é RIFF', Buffer.from('RIFF\0\0\0\0WAVEfmt ')],
    ['PNG cortado', bytes(0x89, 0x50, 0x4e, 0x47)],
  ])('recusa %s', (_nome, conteudo) => {
    expect(reconhecerFoto(conteudo)).toBeNull();
  });
});
