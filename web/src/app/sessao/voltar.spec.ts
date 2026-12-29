import { lerVoltar } from './voltar';

const ID = '0b8f1f6e-6a1d-4c57-9b43-6f1f0c9e2a11';

describe('lerVoltar', () => {
  it.each([
    `/imoveis/${ID}/conversa`,
    `/candidatos/${ID}/conversa`,
    `/conversas/${ID}`,
    `/conversas/${ID.toUpperCase()}`,
  ])('aceita %s', (endereco) => {
    expect(lerVoltar(endereco)).toBe(endereco);
  });

  it.each([
    undefined,
    null,
    ['/conversas', `/conversas/${ID}`],
    '',
    '/meus-imoveis',
    '/conversas',
    `/imoveis/${ID}`,
    `/candidatos/${ID}`,
    `/meus-imoveis/${ID}/conversa`,
    '/conversas/41',
    '/conversas/../sair',
    `/conversas/${ID}/outra`,
    `/conversas/${ID}?ir=longe`,
    `/conversas/${ID}\n`,
    ` /conversas/${ID}`,
    `//site-falso.example.com/conversas/${ID}`,
    `https://site-falso.example.com/conversas/${ID}`,
    `/\\site-falso.example.com/conversas/${ID}`,
    `javascript:alert(1)//conversas/${ID}`,
  ])('ignora %j', (endereco) => {
    expect(lerVoltar(endereco)).toBeNull();
  });
});
