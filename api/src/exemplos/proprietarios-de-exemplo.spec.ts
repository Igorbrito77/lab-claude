import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { criarValidacao } from '../comum/validacao.js';
import { DadosImovelInput } from '../imovel/dto/dados-imovel.input.js';
import { montarEnderecoChave } from '../imovel/endereco-chave.js';
import { DadosInteresseInput } from '../interesse/dto/dados-interesse.input.js';
import { PROPRIETARIOS_DE_EXEMPLO } from './carga-inicial.service.js';

const imoveis = PROPRIETARIOS_DE_EXEMPLO.flatMap((dono) => dono.imoveis);
const candidatos = imoveis.flatMap((imovel) => imovel.candidatos ?? []);

/** A carga grava direto no banco, sem passar pela validação de quem usa a tela. */
describe('Proprietários de exemplo', () => {
  const validacao = criarValidacao();

  it('têm imóveis que o cadastro aceitaria, com fotos que existem', async () => {
    for (const { candidatos: _, fotos, ...dados } of imoveis) {
      const enviado = { ...dados, fotos: fotos.map(() => randomUUID()) };
      await expect(
        validacao.transform(enviado, {
          type: 'body',
          metatype: DadosImovelInput,
        }),
      ).resolves.toEqual(enviado);
      expect(fotos.length).toBeGreaterThanOrEqual(2);
      for (const foto of fotos) {
        expect(existsSync(`exemplos/fotos/${foto}`), foto).toBe(true);
      }
    }
    // Endereço repetido seria pulado pela carga.
    expect(new Set(imoveis.map(montarEnderecoChave)).size).toBe(imoveis.length);
  });

  it('têm candidatos que o formulário aceitaria', async () => {
    for (const { horasAtras: _, visto: __, ...enviado } of candidatos) {
      await expect(
        validacao.transform(enviado, {
          type: 'body',
          metatype: DadosInteresseInput,
        }),
      ).resolves.toEqual(enviado);
    }
  });

  it('RN25 da 008: não usam telefone nem e-mail de alguém de verdade', () => {
    for (const { telefone, email } of [
      ...PROPRIETARIOS_DE_EXEMPLO,
      ...candidatos,
    ]) {
      expect(telefone ?? '31900000000').toMatch(/^\d{2}90000\d{4}$/);
      expect(email).toMatch(/^[a-z._]+@example\.com$/);
    }
  });

  it('nenhum pedido é anterior ao cadastro do imóvel', () => {
    for (const { diasDeCadastro, imoveis } of PROPRIETARIOS_DE_EXEMPLO) {
      for (const { horasAtras } of imoveis.flatMap((i) => i.candidatos ?? [])) {
        expect(horasAtras).toBeLessThan(diasDeCadastro * 24);
      }
    }
  });
});
