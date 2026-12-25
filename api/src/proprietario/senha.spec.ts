import { conferirSenha, gerarHash } from './senha.js';

describe('senha', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const hash = await gerarHash('segredo');

    await expect(conferirSenha('segredo', hash)).resolves.toBe(true);
    await expect(conferirSenha('Segredo', hash)).resolves.toBe(false);
    await expect(conferirSenha('', hash)).resolves.toBe(false);
  });

  it('RN08: não guarda a senha legível nem repete o hash', async () => {
    const [um, outro] = await Promise.all([
      gerarHash('segredo'),
      gerarHash('segredo'),
    ]);

    expect(um).not.toContain('segredo');
    expect(um).not.toBe(outro);
  });

  it('aceita a mesma senha acentuada em outra forma de Unicode', async () => {
    const hash = await gerarHash('maçã');

    await expect(conferirSenha('maçã'.normalize('NFD'), hash)).resolves.toBe(
      true,
    );
  });

  it.each([null, undefined])('recusa quem não tem senha (%s)', async (hash) => {
    await expect(conferirSenha('segredo', hash)).resolves.toBe(false);
  });
});
