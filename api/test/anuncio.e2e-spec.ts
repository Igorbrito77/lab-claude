import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Interesse } from '../src/interesse/interesse.entity.js';
import {
  criarDono,
  enviar,
  enviarFoto,
  limparBanco,
  recusa,
  subirApp,
  type Dono,
} from './apoio.js';

const DADOS = {
  tipo: 'APARTAMENTO',
  cep: '01000000',
  logradouro: 'Rua das Flores',
  complemento: 'Apto 2',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1234.10',
  quartos: 2,
};
const CAMPOS = `id tipo logradouro numero bairro cidade uf valorAluguel quartos areaM2 descricao
  fotos { id url }`;
const ANUNCIOS = `{ anuncios { itens { ${CAMPOS} } } }`;
const ANUNCIO = `query ($id: ID!) { anuncio(id: $id) { ${CAMPOS} } }`;
const REGISTRAR = `mutation ($id: ID!, $dados: DadosInteresseInput!) {
  registrarInteresse(imovelId: $id, dados: $dados)
}`;
const CANDIDATOS = `{
  candidatos { itens { nome telefone email mensagem criadoEm imovel { id } } }
}`;
const RITA = {
  nome: 'Rita',
  telefone: '(31) 99999-0000',
  email: 'rita@example.com',
};

interface TipoGraphql {
  name: string | null;
  ofType?: TipoGraphql | null;
}

/** Sem o "obrigatório" e o "lista" que embrulham o tipo. */
function nomeDoTipo({ name, ofType }: TipoGraphql): string | null {
  return ofType ? nomeDoTipo(ofType) : name;
}

describe('Anúncio e interesse (e2e)', () => {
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

  beforeEach(() => banco.query('TRUNCATE imovel, foto CASCADE'));

  afterAll(() => app?.close());

  async function cadastrar(dono: Dono, numero: string): Promise<string> {
    const fotos = [await enviarFoto(app, dono.cookie)];
    const { data } = await enviar<{ cadastrarImovel: { id: string } }>(
      app,
      `mutation ($dados: DadosImovelInput!) {
        cadastrarImovel(dados: $dados) { id }
      }`,
      { dados: { ...DADOS, numero, fotos } },
      dono.cookie,
    );
    return data!.cadastrarImovel.id;
  }

  const inativar = (dono: Dono, id: string) =>
    enviar(
      app,
      'mutation ($id: ID!) { inativarImovel(id: $id) { id } }',
      { id },
      dono.cookie,
    );
  const registrar = (id: string, mudanca: object = {}, cookie = '') =>
    enviar(app, REGISTRAR, { id, dados: { ...RITA, ...mudanca } }, cookie);
  /** Os de um imóvel, entre todos os que o dono recebe. */
  const candidatos = async (dono: Dono, id: string) =>
    (
      await enviar<{ candidatos: { itens: Interesse[] } }>(
        app,
        CANDIDATOS,
        {},
        dono.cookie,
      )
    ).data!.candidatos.itens.filter(({ imovel }) => imovel!.id === id);
  const gravados = () => banco.getRepository(Interesse).count();

  describe('listagem pública', () => {
    it('CA17: sem login, mostra os ativos de todos, do mais recente ao antigo', async () => {
      const daAna = await cadastrar(ana, '1');
      const doBeto = await cadastrar(beto, '2');
      const inativo = await cadastrar(ana, '3');
      const ultimo = await cadastrar(ana, '4');
      await inativar(ana, inativo);

      const { data } = await enviar<{ anuncios: { itens: { id: string }[] } }>(
        app,
        ANUNCIOS,
      );
      expect(data!.anuncios.itens.map(({ id }) => id)).toEqual([
        ultimo,
        doBeto,
        daAna,
      ]);
    });

    it('RN18: a consulta por id traz os mesmos dados da listagem', async () => {
      const id = await cadastrar(ana, '1');
      const { data: lista } = await enviar<{ anuncios: { itens: object[] } }>(
        app,
        ANUNCIOS,
      );
      const { data } = await enviar<{ anuncio: object }>(app, ANUNCIO, { id });

      expect(data!.anuncio).toEqual({
        id,
        tipo: 'APARTAMENTO',
        logradouro: 'Rua das Flores',
        numero: '1',
        bairro: 'Centro',
        cidade: 'São Paulo',
        uf: 'SP',
        valorAluguel: '1234.10',
        quartos: 2,
        areaM2: null,
        descricao: null,
        fotos: [
          {
            id: expect.any(String) as string,
            url: expect.any(String) as string,
          },
        ],
      });
      expect(lista!.anuncios.itens).toEqual([data!.anuncio]);
    });

    it.each(['complemento', 'cep', 'ativo'])(
      'CA16 da 004: não oferece %s ao visitante',
      async (campo) => {
        await cadastrar(ana, '1');
        const resposta = await enviar(
          app,
          `{ anuncios { itens { ${campo} } } }`,
        );

        expect(resposta.data).toBeUndefined();
        expect(resposta.errors![0].message).toContain('Cannot query field');
      },
    );

    it('RN36: `meu` só é verdadeiro para o dono do imóvel', async () => {
      const id = await cadastrar(ana, '1');
      const meu = async (cookie?: string) => {
        const { data } = await enviar<{ anuncio: { meu: boolean } }>(
          app,
          'query ($id: ID!) { anuncio(id: $id) { meu } }',
          { id },
          cookie,
        );
        return data!.anuncio.meu;
      };

      expect(await meu(ana.cookie)).toBe(true);
      expect(await meu(beto.cookie)).toBe(false);
      expect(await meu()).toBe(false);
    });

    it('CA20: imóvel inativo e inexistente recebem a mesma resposta', async () => {
      const id = await cadastrar(ana, '1');
      await inativar(ana, id);

      for (const alvo of [id, '00000000-0000-4000-8000-000000000000', 'abc']) {
        const resposta = await enviar(app, ANUNCIO, { id: alvo });
        expect(recusa(resposta)).toMatchObject({
          codigo: 'IMOVEL_INDISPONIVEL',
        });
      }
    });
  });

  describe('proprietário do anúncio (spec 006)', () => {
    const PROPRIETARIO = `query ($id: ID!) {
      anuncio(id: $id) {
        proprietario {
          nome telefone apresentacao foto { id url } anunciaDesde imoveisAtivos
        }
      }
    }`;
    interface Recebido {
      foto: { url: string } | null;
      anunciaDesde: string;
    }
    const buscar = async (id: string) => {
      const { data } = await enviar<{ anuncio: { proprietario: Recebido } }>(
        app,
        PROPRIETARIO,
        { id },
      );
      return data!.anuncio.proprietario;
    };
    const cadastradoEm = (id: string, data: string) =>
      banco.query('UPDATE imovel SET criado_em = $2 WHERE id = $1', [id, data]);

    it('CA13: perfil completo, com o primeiro imóvel inativo contando só na data', async () => {
      const antigo = await cadastrar(ana, '1');
      await cadastradoEm(antigo, '2026-11-10T12:00:00Z');
      await inativar(ana, antigo);
      const aberto = await cadastrar(ana, '2');
      await cadastradoEm(aberto, '2026-12-05T12:00:00Z');
      await cadastradoEm(await cadastrar(ana, '3'), '2026-12-06T12:00:00Z');
      await cadastrar(beto, '4');
      const foto = await enviarFoto(app, ana.cookie);
      await enviar(
        app,
        'mutation ($dados: DadosPerfilInput!) { editarPerfil(dados: $dados) { nome } }',
        {
          dados: {
            nome: 'Ana',
            telefone: '(31) 99999-0000',
            apresentacao: 'Oi.\n\nAlugo há anos.',
            foto,
          },
        },
        ana.cookie,
      );

      const proprietario = await buscar(aberto);
      expect(proprietario).toEqual({
        nome: 'Ana',
        telefone: '31999990000',
        apresentacao: 'Oi.\n\nAlugo há anos.',
        foto: { id: foto, url: `/fotos/${foto}` },
        anunciaDesde: '2026-11-10T12:00:00.000Z',
        imoveisAtivos: 2,
      });
      // O endereço da foto abre sem login.
      await request(app.getHttpServer())
        .get(proprietario.foto!.url)
        .expect(200);
    });

    it('CA14: perfil só com o nome', async () => {
      const id = await cadastrar(beto, '1');

      expect(await buscar(id)).toEqual({
        nome: 'Beto',
        telefone: null,
        apresentacao: null,
        foto: null,
        anunciaDesde: expect.any(String) as string,
        imoveisAtivos: 1,
      });
    });

    it('CA16: só estes dados são públicos, e o e-mail não é um deles', async () => {
      // Conferidos um a um: acrescentar um campo aqui é decidir que qualquer pessoa pode vê-lo.
      const { data } = await enviar<{
        __type: { fields: { name: string }[] };
      }>(app, '{ __type(name: "PerfilPublico") { fields { name } } }');
      expect(data!.__type.fields.map(({ name }) => name).sort()).toEqual([
        'anunciaDesde',
        'apresentacao',
        'foto',
        'imoveisAtivos',
        'nome',
        'telefone',
      ]);

      const id = await cadastrar(ana, '1');
      const resposta = await enviar(
        app,
        'query ($id: ID!) { anuncio(id: $id) { proprietario { email } } }',
        { id },
      );
      expect(resposta.data).toBeUndefined();
      expect(resposta.errors![0].message).toContain('Cannot query field');
    });

    it('CA16: quem só tem imóvel inativo fica fora do alcance', async () => {
      const id = await cadastrar(ana, '1');
      await inativar(ana, id);

      const resposta = await enviar(app, PROPRIETARIO, { id });
      expect(recusa(resposta)?.codigo).toBe('IMOVEL_INDISPONIVEL');
      expect(resposta.data).toBeNull();
    });

    it('CA16: nenhuma outra consulta devolve o perfil de um proprietário', async () => {
      const { data } = await enviar<{
        __schema: {
          types: {
            name: string;
            fields: { name: string; type: TipoGraphql }[] | null;
          }[];
        };
      }>(
        app,
        `{ __schema { types { name fields { name type {
          name ofType { name ofType { name ofType { name } } }
        } } } } }`,
      );
      const queDevolvem = (tipo: string) =>
        data!.__schema.types.flatMap(({ name, fields }) =>
          (fields ?? [])
            .filter(({ type }) => nomeDoTipo(type) === tipo)
            .map((campo) => `${name}.${campo.name}`),
        );

      expect(queDevolvem('PerfilPublico')).toEqual(['Anuncio.proprietario']);
      expect(queDevolvem('Perfil').sort()).toEqual([
        'Mutation.editarPerfil',
        'Query.meuPerfil',
      ]);
    });
  });

  describe('interesse', () => {
    it('CA23: o visitante envia, e o dono vê no topo dos candidatos', async () => {
      const id = await cadastrar(ana, '1');
      await registrar(id, {
        nome: 'Antigo',
        email: 'antigo@example.com',
        mensagem: 'Aceita gato?',
      });
      const resposta = await registrar(id);
      const recebidos = await candidatos(ana, id);

      expect(resposta).toEqual({ data: { registrarInteresse: true } });
      expect(recebidos).toMatchObject([
        { ...RITA, telefone: '31999990000', mensagem: null },
        { nome: 'Antigo', mensagem: 'Aceita gato?' },
      ]);
      const [{ criadoEm }] = recebidos;
      expect(Date.now() - new Date(criadoEm).getTime()).toBeLessThan(60_000);
    });

    it('CA24: aponta os campos inválidos e não grava', async () => {
      const id = await cadastrar(ana, '1');
      const resposta = await registrar(id, {
        nome: '  ',
        telefone: '99990000',
      });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'nome' }, { campo: 'telefone' }],
      });
      expect(await gravados()).toBe(0);
    });

    it('CA25: recusa interesse em imóvel inativado', async () => {
      const id = await cadastrar(ana, '1');
      await inativar(ana, id);

      expect(recusa(await registrar(id))?.codigo).toBe('IMOVEL_INDISPONIVEL');
      expect(await gravados()).toBe(0);
    });

    it('CA25: recusa quando a inativação termina durante o envio', async () => {
      const id = await cadastrar(ana, '1');
      const inativacao = banco.createQueryRunner();
      await inativacao.startTransaction();
      try {
        await inativacao.query(
          'UPDATE imovel SET ativo = false WHERE id = $1',
          [id],
        );
        const envio = registrar(id);
        // O envio fica esperando a trava: sem ela, já teria sido aceito aqui.
        await new Promise((resolver) => setTimeout(resolver, 300));
        await inativacao.commitTransaction();

        expect(recusa(await envio)?.codigo).toBe('IMOVEL_INDISPONIVEL');
        expect(await gravados()).toBe(0);
      } finally {
        await inativacao.release();
      }
    });

    it('CA26: o candidato continua visível depois de inativar o imóvel', async () => {
      const id = await cadastrar(ana, '1');
      await registrar(id);
      await inativar(ana, id);

      expect(await candidatos(ana, id)).toHaveLength(1);
    });

    it('CA33: recusa o interesse do dono no próprio imóvel, e aceita o de outro proprietário', async () => {
      const id = await cadastrar(ana, '1');

      expect(recusa(await registrar(id, {}, ana.cookie))?.codigo).toBe(
        'INTERESSE_NO_PROPRIO_IMOVEL',
      );
      expect(await gravados()).toBe(0);
      expect(await registrar(id, {}, beto.cookie)).toEqual({
        data: { registrarInteresse: true },
      });
    });

    it('CA34: recusa o mesmo e-mail no mesmo imóvel, sem diferenciar maiúsculas', async () => {
      const id = await cadastrar(ana, '1');
      const outro = await cadastrar(ana, '2');
      await registrar(id);
      const repetido = await registrar(id, {
        nome: 'Rita Souza',
        email: 'RITA@example.com',
      });

      expect(recusa(repetido)?.codigo).toBe('INTERESSE_REPETIDO');
      expect(await candidatos(ana, id)).toMatchObject([{ nome: 'Rita' }]);
      // Em outro imóvel, o mesmo e-mail vale.
      expect((await registrar(outro)).errors).toBeUndefined();
    });

    it('CA34: de dois envios simultâneos iguais, só um é gravado', async () => {
      const id = await cadastrar(ana, '1');
      const respostas = await Promise.all([registrar(id), registrar(id)]);

      expect(
        respostas.map((resposta) => recusa(resposta)?.codigo).sort(),
      ).toEqual(['INTERESSE_REPETIDO', undefined]);
      expect(await gravados()).toBe(1);
    });

    it('CA05: não mostra os candidatos a outro proprietário', async () => {
      const id = await cadastrar(ana, '1');
      await registrar(id);

      expect(await enviar(app, CANDIDATOS, {}, beto.cookie)).toEqual({
        data: { candidatos: { itens: [] } },
      });
    });
  });
});
