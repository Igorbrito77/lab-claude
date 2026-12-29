import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Imovel } from '../src/imovel/imovel.entity.js';
import {
  criarDono,
  enviar as enviarComo,
  enviarFoto,
  limparBanco,
  recusa,
  subirApp,
  type Dono,
} from './apoio.js';

const CAMPOS = `id tipo cep logradouro numero complemento bairro cidade uf
  valorAluguel quartos areaM2 descricao ativo fotos { id url }`;
const CADASTRAR = `mutation ($dados: DadosImovelInput!) {
  cadastrarImovel(dados: $dados) { ${CAMPOS} }
}`;
const LISTAR = `query ($situacao: SituacaoImovel) {
  meusImoveis(situacao: $situacao) { itens { ${CAMPOS} } }
}`;
const EDITAR = `mutation ($id: ID!, $dados: DadosImovelInput!) {
  editarImovel(id: $id, dados: $dados) { ${CAMPOS} }
}`;
const INATIVAR = `mutation ($id: ID!) { inativarImovel(id: $id) { ${CAMPOS} } }`;
const REATIVAR = `mutation ($id: ID!) { reativarImovel(id: $id) { ${CAMPOS} } }`;
const BUSCAR = `query ($id: ID!) { meuImovel(id: $id) { ${CAMPOS} } }`;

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
  let ana: Dono;
  let beto: Dono;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
    await limparBanco(app);
    ana = await criarDono(app, 'Ana');
    beto = await criarDono(app, 'Beto');
  });

  // Só existe o banco de teste aqui: vitest.config.e2e.ts troca a DATABASE_URL.
  beforeEach(() => banco.query('TRUNCATE imovel CASCADE'));

  afterAll(() => app?.close());

  /** Pedido da Ana, dona dos imóveis destes testes. */
  const enviar = <T>(
    aplicacao: INestApplication<App>,
    query: string,
    variables: object = {},
  ) => enviarComo<T>(aplicacao, query, variables, ana.cookie);

  /** Como na tela: a foto sobe antes, e o imóvel é gravado com o id dela. */
  async function cadastrar(mudanca: object = {}, dono = ana) {
    const fotos = [await enviarFoto(app, dono.cookie)];
    return enviarComo<{ cadastrarImovel: Imovel }>(
      app,
      CADASTRAR,
      { dados: { ...DADOS, fotos, ...mudanca } },
      dono.cookie,
    );
  }

  async function cadastrado(mudanca: object = {}): Promise<Imovel> {
    const { data, errors } = await cadastrar(mudanca);
    expect(errors).toBeUndefined();
    return data!.cadastrarImovel;
  }

  async function listar(situacao?: string): Promise<Imovel[]> {
    const { data, errors } = await enviar<{ meusImoveis: { itens: Imovel[] } }>(
      app,
      LISTAR,
      { situacao },
    );
    expect(errors).toBeUndefined();
    return data!.meusImoveis.itens;
  }

  /** Mantém as fotos que o imóvel já tem, salvo se a mudança trouxer outras. */
  async function editar(id: string, mudanca: object = {}) {
    const { data } = await enviar<{ meuImovel: Imovel }>(app, BUSCAR, { id });
    const fotos = data!.meuImovel.fotos.map((foto) => foto.id);
    return enviar<{ editarImovel: Imovel }>(app, EDITAR, {
      id,
      dados: { ...DADOS, fotos, ...mudanca },
    });
  }

  async function inativar(id: string): Promise<Imovel> {
    const { data, errors } = await enviar<{ inativarImovel: Imovel }>(
      app,
      INATIVAR,
      { id },
    );
    expect(errors).toBeUndefined();
    return data!.inativarImovel;
  }

  async function reativar(id: string): Promise<Imovel> {
    const { data, errors } = await enviar<{ reativarImovel: Imovel }>(
      app,
      REATIVAR,
      { id },
    );
    expect(errors).toBeUndefined();
    return data!.reativarImovel;
  }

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
        fotos: [{ id: novo.fotos[0].id, url: `/fotos/${novo.fotos[0].id}` }],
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
      await inativar(id);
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
      // As fotos sobem antes, para os cadastros chegarem juntos de verdade.
      const fotos = await Promise.all(
        Array.from({ length: 5 }, () => enviarFoto(app, ana.cookie)),
      );
      const respostas = await Promise.all(
        fotos.map((foto) =>
          enviar(app, CADASTRAR, { dados: { ...DADOS, fotos: [foto] } }),
        ),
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
      await inativar(inativo.id);

      expect((await listar()).map(({ id }) => id)).toEqual([ativo.id]);
      expect((await listar('INATIVO')).map(({ id }) => id)).toEqual([
        inativo.id,
      ]);
    });

    it('consulta um imóvel pelo id', async () => {
      const novo = await cadastrado({ quartos: 2, areaM2: '72.5' });
      const { data } = await enviar<{ meuImovel: Imovel }>(app, BUSCAR, {
        id: novo.id,
      });

      expect(data!.meuImovel).toEqual({ ...novo, quartos: 2, areaM2: '72.50' });
    });

    it.each(['00000000-0000-4000-8000-000000000000', 'abc'])(
      'informa que o id %s não existe',
      async (id) => {
        const resposta = await enviar(app, BUSCAR, { id });
        expect(recusa(resposta)?.codigo).toBe('IMOVEL_NAO_ENCONTRADO');
      },
    );
  });

  describe('edição', () => {
    it('CA09: altera só o valor sem acusar o próprio endereço', async () => {
      const original = await cadastrado();
      const { data, errors } = await editar(original.id, {
        valorAluguel: '1500',
      });

      expect(errors).toBeUndefined();
      expect(data!.editarImovel).toEqual({
        ...original,
        valorAluguel: '1500.00',
      });
      expect(await listar()).toEqual([data!.editarImovel]);
    });

    it('RN09: aceita corrigir a escrita do próprio endereço', async () => {
      const { id } = await cadastrado({ logradouro: 'rua sao joao' });
      const { data } = await editar(id, { logradouro: 'Rua São João' });

      expect(data!.editarImovel.logradouro).toBe('Rua São João');
    });

    it('CA10: recusa o endereço de outro imóvel e não altera nada', async () => {
      const a = await cadastrado({ numero: '1' });
      await cadastrado({ numero: '2' });
      const resposta = await editar(a.id, {
        numero: '2',
        valorAluguel: '9999',
      });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'ENDERECO_DUPLICADO',
        imovelInativo: false,
      });
      expect(await listar()).toContainEqual(a);
    });

    it('RN09: libera o endereço antigo depois da mudança', async () => {
      const { id } = await cadastrado({ numero: '1' });
      await editar(id, { numero: '2' });
      await cadastrado({ numero: '1' });

      expect(recusa(await cadastrar({ numero: '2' }))?.codigo).toBe(
        'ENDERECO_DUPLICADO',
      );
    });

    it('RN09: valida os campos como no cadastro', async () => {
      const original = await cadastrado();
      const resposta = await editar(original.id, { cidade: ' ' });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'cidade' }],
      });
      expect(await listar()).toEqual([original]);
    });

    it('esvazia o campo opcional que não foi enviado', async () => {
      const { id } = await cadastrado({ quartos: 2, descricao: 'Reformado' });
      const { data } = await editar(id);

      expect(data!.editarImovel).toMatchObject({
        quartos: null,
        descricao: null,
      });
    });

    it('CA13: recusa editar imóvel inativo', async () => {
      const { id } = await cadastrado();
      const inativo = await inativar(id);
      const resposta = await editar(id, { valorAluguel: '1500' });

      expect(recusa(resposta)?.codigo).toBe('IMOVEL_INATIVO');
      expect(resposta.errors![0].message).toMatch(/Reative/);
      expect(await listar('INATIVO')).toEqual([inativo]);
    });
  });

  describe('inativação e reativação', () => {
    it('CA11: sai dos ativos e mantém os dados nos inativos', async () => {
      const original = await cadastrado({ quartos: 2, descricao: 'Reformado' });
      await inativar(original.id);

      expect(await listar()).toEqual([]);
      expect(await listar('INATIVO')).toEqual([{ ...original, ativo: false }]);
    });

    it('CA14: volta para os ativos com os mesmos dados', async () => {
      const original = await cadastrado({ quartos: 2, descricao: 'Reformado' });
      await inativar(original.id);
      await reativar(original.id);

      expect(await listar()).toEqual([original]);
      expect(await listar('INATIVO')).toEqual([]);
    });

    it('aceita repetir a mesma situação', async () => {
      const { id } = await cadastrado();

      expect((await reativar(id)).ativo).toBe(true);
      await inativar(id);
      expect((await inativar(id)).ativo).toBe(false);
    });

    it('muda só o imóvel pedido', async () => {
      const outro = await cadastrado({ numero: '1' });
      const { id } = await cadastrado({ numero: '2' });
      await inativar(id);

      expect(await listar()).toEqual([outro]);
    });
  });

  describe('imóvel de outro proprietário (spec 002)', () => {
    it.each([
      ['consultar', BUSCAR],
      ['editar', EDITAR],
      ['inativar', INATIVAR],
      ['reativar', REATIVAR],
    ])('CA05: recusa %s e nada muda', async (_acao, operacao) => {
      const original = await cadastrado();
      const resposta = await enviarComo(
        app,
        operacao,
        {
          id: original.id,
          ...(operacao === EDITAR && {
            dados: { ...DADOS, valorAluguel: '1', fotos: [] },
          }),
        },
        beto.cookie,
      );

      expect(recusa(resposta)?.codigo).toBe('IMOVEL_NAO_ENCONTRADO');
      expect(await listar()).toEqual([original]);
    });

    it('CA22: cada um lista só os seus', async () => {
      const daAna = await cadastrado({ numero: '1' });
      const { data: doBeto } = await cadastrar({ numero: '2' }, beto);
      const { data } = await enviarComo<{ meusImoveis: { itens: Imovel[] } }>(
        app,
        LISTAR,
        {},
        beto.cookie,
      );

      expect(await listar()).toEqual([daAna]);
      expect(data!.meusImoveis.itens).toEqual([doBeto!.cadastrarImovel]);
    });

    it.each([false, true])(
      'CA09: endereço repetido não revela a situação do existente (inativo: %s)',
      async (inativo) => {
        const { id } = await cadastrado();
        if (inativo) await inativar(id);
        const resposta = await cadastrar({}, beto);

        expect(recusa(resposta)).toMatchObject({
          codigo: 'ENDERECO_DUPLICADO',
          imovelInativo: false,
        });
        expect(resposta.errors![0].message).toBe(
          'Este endereço já está cadastrado.',
        );
        expect(await gravados()).toBe(1);
      },
    );
  });

  it.each([
    ['editar', EDITAR],
    ['inativar', INATIVAR],
    ['reativar', REATIVAR],
  ])('informa que o imóvel não existe ao %s', async (_acao, operacao) => {
    const resposta = await enviar(app, operacao, {
      id: '00000000-0000-4000-8000-000000000000',
      ...(operacao === EDITAR && { dados: { ...DADOS, fotos: [] } }),
    });
    expect(recusa(resposta)?.codigo).toBe('IMOVEL_NAO_ENCONTRADO');
  });

  it('CA15, CA26: não oferece operação que apague imóvel nem interesse', async () => {
    const { data } = await enviar<{
      __schema: { mutationType: { fields: { name: string }[] } };
    }>(app, '{ __schema { mutationType { fields { name } } } }');

    // Mutation nova entra aqui de propósito: é a hora de conferir que ela não apaga imóvel (RN13)
    // nem interesse (RN27 da spec 002), e que não altera nem apaga conversa ou mensagem (RN14 da 009).
    expect(
      data!.__schema.mutationType.fields.map(({ name }) => name).sort(),
    ).toEqual([
      'cadastrarImovel',
      'cadastrarProprietario',
      'editarImovel',
      'editarPerfil',
      'entrar',
      'enviarMensagem',
      'inativarImovel',
      'iniciarConversaComCandidato',
      'iniciarConversaComProprietario',
      'marcarConversaComoLida',
      'marcarNotificacoesComoLidas',
      'reativarImovel',
      'registrarInteresse',
      'sair',
    ]);
  });
});
