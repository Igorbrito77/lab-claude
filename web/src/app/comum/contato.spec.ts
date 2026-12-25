import { linkDoEmail, linkDoTelefone, linkDoWhatsApp } from './contato';

describe('linkDoWhatsApp', () => {
  it('RN14: abre a conversa com o celular e o texto, inclusive com caracteres especiais', () => {
    const link = new URL(linkDoWhatsApp('31999990000', 'Olá, Zé & Cia! Tudo bem? #1')!);

    expect(link.origin + link.pathname).toBe('https://wa.me/5531999990000');
    expect([...link.searchParams]).toEqual([['text', 'Olá, Zé & Cia! Tudo bem? #1']]);
    expect(link.hash).toBe('');
  });

  it.each(['4833330000', '3188887777', '31899990000', ''])('RN14: %s não é celular', (telefone) => {
    expect(linkDoWhatsApp(telefone, 'Olá')).toBeNull();
  });
});

it('RN13: liga com o código do país', () => {
  expect(linkDoTelefone('4833330000')).toBe('tel:+554833330000');
});

it('RN13: escreve só para o candidato, mesmo que o e-mail tenha caracteres especiais', () => {
  expect(linkDoEmail('rita@example.com')).toBe('mailto:rita@example.com');
  expect(linkDoEmail('a?cc=b&c@example.com')).toBe('mailto:a%3Fcc%3Db%26c@example.com');
});
