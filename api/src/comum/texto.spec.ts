import { contendo } from './texto.js';

describe('contendo', () => {
  it.each([
    ['rita', '%rita%'],
    ['50%', '%50\\%%'],
    ['ana_lima', '%ana\\_lima%'],
    ['a\\b', '%a\\\\b%'],
  ])('escapa os curingas de %j', (texto, esperado) => {
    expect(contendo(texto)).toBe(esperado);
  });
});
