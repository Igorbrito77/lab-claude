import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Imovel } from '../src/imovel/imovel.entity.js';
import { enviar, recusa, subirApp } from './apoio.js';

const CAMPOS = `id tipo cep logradouro numero complemento bairro cidade uf
  valorAluguel quartos areaM2 descricao ativo`;
const CADASTRAR = `mutation ($dados: DadosImovelInput!) {
  cadastrarImovel(dados: $dados) { ${CAMPOS} }
}`;
const LISTAR = `query ($situacao: SituacaoImovel) {
  imoveis(situacao: $situacao) { ${CAMPOS} }
}`;
const BUSCAR = `query ($id: ID!) { imovel(id: $id) { ${CAMPOS} } }`;

const DADOS = {
  tipo: 'APARTAMENTO',
  cep: '01000-000',
  logradouro: 'Rua São João',
  numero: '10',
  complemento: 'Apto 2',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1234.10',
};

describe('Imóvel (e2e)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
  });

  // Só existe o banco de teste aqui: vitest.config.e2e.ts troca a DATABASE_URL.
  beforeEach(() => banco.query('TRUNCATE imovel'));

  afterAll(() => app?.close());

  const cadastrar = (mudanca: object = {}) =>
    enviar<{ cadastrarImovel: Imovel }>(app, CADASTRAR, {
      dados: { ...DADOS, ...mudanca },
    });

  async function cadastrado(mudanca: object = {}): Promise<Imovel> {
    const { data, errors } = await cadastrar(mudanca);
    expect(errors).toBeUndefined();
    return data!.cadastrarImovel;
  }

  async function listar(situacao?: string): Promise<Imovel[]> {
    const { data, errors } = await enviar<{ imoveis: Imovel[] }>(app, LISTAR, {
      situacao,
    });
    expect(errors).toBeUndefined();
    return data!.imoveis;
  }

  const inativarNoBanco = (id: string) =>
    banco.getRepository(Imovel).update({ id }, { ativo: false });

  const gravados = () => banco.getRepository(Imovel).count();

  describe('cadastro', () => {
    it('CA01: grava como ativo e mostra no topo da listagem', async () => {
      const antigo = await cadastrado({ numero: '1' });
      const novo = await cadastrado({ numero: '2' });

      expect(novo).toEqual({
        ...DADOS,
        id: novo.id,
        cep: '01000000',
        numero: '2',
        quartos: null,
        areaM2: null,
        descricao: null,
        ativo: true,
      });
      expect((await listar()).map(({ id }) => id)).toEqual([
        novo.id,
        antigo.id,
      ]);
    });

    it('CA02: recusa logradouro só com espaços e aponta o campo', async () => {
      const resposta = await cadastrar({ logradouro: '   ' });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'logradouro', mensagem: 'Campo obrigatório' }],
      });
      expect(await gravados()).toBe(0);
    });

    it('CA03: recusa valor de aluguel zero enviado direto para a API', async () => {
      const resposta = await cadastrar({ valorAluguel: '0' });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'valorAluguel' }],
      });
      expect(await gravados()).toBe(0);
    });

    it.each([
      ['1234.10', '1234.10'],
      ['1234.1', '1234.10'],
      ['0.01', '0.01'],
      ['9999999999.99', '9999999999.99'],
    ])('CA04: mantém os centavos de %s', async (enviado, gravado) => {
      const novo = await cadastrado({ valorAluguel: enviado });

      expect(novo.valorAluguel).toBe(gravado);
      expect((await listar())[0].valorAluguel).toBe(gravado);
    });
  });

  describe('endereço duplicado', () => {
    it('CA05: recusa o mesmo endereço escrito de outro jeito', async () => {
      await cadastrado();
      const resposta = await cadastrar({
        cep: '01000000',
        logradouro: 'rua sao joao',
        complemento: ' APTO 2 ',
      });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'ENDERECO_DUPLICADO',
        imovelInativo: false,
      });
      expect(await gravados()).toBe(1);
    });

    it('CA06: orienta a reativar quando o existente está inativo', async () => {
      const { id } = await cadastrado();
      await inativarNoBanco(id);
      const resposta = await cadastrar();

      expect(recusa(resposta)).toMatchObject({
        codigo: 'ENDERECO_DUPLICADO',
        imovelInativo: true,
      });
      expect(resposta.errors![0].message).toMatch(/inativo.*Reative/);
      expect(await gravados()).toBe(1);
    });

    it('CA07: aceita o mesmo endereço com outro complemento', async () => {
      await cadastrado();
      await cadastrado({ complemento: 'Apto 3' });

      expect(await gravados()).toBe(2);
    });

    it('CA08: aceita só uma de várias gravações simultâneas', async () => {
      const respostas = await Promise.all(
        Array.from({ length: 5 }, () => cadastrar()),
      );

      const recusadas = respostas.filter(({ errors }) => errors);
      expect(recusadas.map((r) => recusa(r)?.codigo)).toEqual(
        Array(4).fill('ENDERECO_DUPLICADO'),
      );
      expect(await gravados()).toBe(1);
    });
  });

  describe('listagem e consulta', () => {
    it('RN08: separa os ativos dos inativos', async () => {
      const ativo = await cadastrado({ numero: '1' });
      const inativo = await cadastrado({ numero: '2' });
      await inativarNoBanco(inativo.id);

      expect((await listar()).map(({ id }) => id)).toEqual([ativo.id]);
      expect((await listar('INATIVO')).map(({ id }) => id)).toEqual([
        inativo.id,
      ]);
    });

    it('consulta um imóvel pelo id', async () => {
      const novo = await cadastrado({ quartos: 2, areaM2: '72.5' });
      const { data } = await enviar<{ imovel: Imovel }>(app, BUSCAR, {
        id: novo.id,
      });

      expect(data!.imovel).toEqual({ ...novo, quartos: 2, areaM2: '72.50' });
    });

    it.each(['00000000-0000-4000-8000-000000000000', 'abc'])(
      'informa que o id %s não existe',
      async (id) => {
        const resposta = await enviar(app, BUSCAR, { id });
        expect(recusa(resposta)?.codigo).toBe('IMOVEL_NAO_ENCONTRADO');
      },
    );
  });
});
