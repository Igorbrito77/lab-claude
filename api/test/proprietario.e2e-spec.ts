import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Proprietario } from '../src/proprietario/proprietario.entity.js';
import {
  criarDono,
  enviar,
  enviarFoto,
  ENTRAR,
  lerCookie,
  limparBanco,
  pedir,
  recusa,
  SENHA,
  subirApp,
  type Dono,
} from './apoio.js';

const CADASTRAR = `mutation ($dados: DadosCadastroInput!) {
  cadastrarProprietario(dados: $dados) { id nome }
}`;
const CAMPOS = 'nome email telefone apresentacao foto { id url }';
const MEU_PERFIL = `{ meuPerfil { ${CAMPOS} } }`;
const EDITAR = `mutation ($dados: DadosPerfilInput!) {
  editarPerfil(dados: $dados) { ${CAMPOS} }
}`;
const MEUS_IMOVEIS = '{ meusImoveis { itens { bairro } } }';
const CADASTRAR_IMOVEL = `mutation ($dados: DadosImovelInput!) {
  cadastrarImovel(dados: $dados) { id }
}`;
const RITA = {
  nome: 'Rita Lima',
  email: 'rita@example.com',
  senha: 'segredo-da-rita',
  telefone: '(31) 99999-0000',
};
const IMOVEL = {
  tipo: 'CASA',
  cep: '01000000',
  logradouro: 'Rua A',
  numero: '1',
  bairro: 'Lapa',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1000.00',
};

interface PerfilRecebido {
  nome: string;
  email: string;
  telefone: string | null;
  apresentacao: string | null;
  foto: { id: string; url: string } | null;
}

describe('Conta e perfil do proprietário (e2e)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;
  let ana: Dono;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
  });

  beforeEach(async () => {
    await limparBanco(app);
    ana = await criarDono(app, 'Ana');
  });

  afterAll(() => app?.close());

  const cadastrar = (mudanca: object = {}) =>
    pedir(app, CADASTRAR, { dados: { ...RITA, ...mudanca } });
  const entrar = (email: string, senha: string) =>
    pedir(app, ENTRAR, { dados: { email, senha } });
  const contas = () => banco.getRepository(Proprietario).count();
  const cadastrarImovel = async (cookie: string, numero: string) => {
    const fotos = [await enviarFoto(app, cookie)];
    const dados = { ...IMOVEL, numero, fotos };
    return enviar(app, CADASTRAR_IMOVEL, { dados }, cookie);
  };

  describe('cadastro', () => {
    it('CA02: a conta nova já entra, começa sem imóveis e entra de novo depois', async () => {
      await cadastrarImovel(ana.cookie, '1');
      const resposta = await cadastrar();
      const cookie = lerCookie(resposta.headers);

      expect(resposta.body).toEqual({
        data: {
          cadastrarProprietario: {
            id: expect.any(String) as string,
            nome: 'Rita Lima',
          },
        },
      });
      await expect(enviar(app, MEUS_IMOVEIS, {}, cookie)).resolves.toEqual({
        data: { meusImoveis: { itens: [] } },
      });
      await cadastrarImovel(cookie, '2');
      await expect(enviar(app, MEUS_IMOVEIS, {}, cookie)).resolves.toEqual({
        data: { meusImoveis: { itens: [{ bairro: 'Lapa' }] } },
      });

      await enviar(app, 'mutation { sair }', {}, cookie);
      const volta = await entrar(RITA.email, RITA.senha);
      expect(lerCookie(volta.headers)).toMatch(/^aluguel_sessao=.+/);
    });

    it('CA02: a sessão da conta nova tem a proteção e a duração do login', async () => {
      const { headers } = await cadastrar();
      const [cookie] = headers['set-cookie'] as unknown as string[];

      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
      const [{ horas }] = await banco.query<{ horas: string }[]>(
        `SELECT extract(epoch FROM max(expira_em) - now()) / 3600 AS horas FROM sessao`,
      );
      expect(Number(horas)).toBeCloseTo(8, 1);
    });

    it('CA03: aponta todos os campos inválidos e não cria a conta', async () => {
      const { body, headers } = await cadastrar({
        nome: '  ',
        email: 'rita@',
        telefone: '9999-0000',
        senha: '1234567',
      });

      expect(recusa(body)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [
          { campo: 'nome' },
          { campo: 'email' },
          { campo: 'senha' },
          { campo: 'telefone' },
        ],
      });
      expect(lerCookie(headers)).toBe('');
      expect(await contas()).toBe(1);
    });

    it('CA05: recusa e-mail já usado, sem mexer na conta existente', async () => {
      const { body, headers } = await cadastrar({ email: 'ANA@example.com' });

      expect(recusa(body)).toMatchObject({
        codigo: 'EMAIL_JA_CADASTRADO',
        campos: [{ campo: 'email' }],
      });
      expect(lerCookie(headers)).toBe('');
      expect(await contas()).toBe(1);
      expect((await entrar(ana.email, SENHA)).body).toEqual({
        data: { entrar: { id: ana.id, nome: 'Ana' } },
      });
    });

    it('ninguém assume a conta que ainda não tem senha', async () => {
      await banco.query('UPDATE proprietario SET senha_hash = NULL');
      const { body } = await cadastrar({ email: ana.email });

      expect(recusa(body)?.codigo).toBe('EMAIL_JA_CADASTRADO');
      expect(recusa((await entrar(ana.email, RITA.senha)).body)?.codigo).toBe(
        'CREDENCIAIS_INVALIDAS',
      );
    });

    it('CA06: de dois cadastros simultâneos iguais, só um cria a conta', async () => {
      const respostas = await Promise.all([cadastrar(), cadastrar()]);
      const codigos = respostas.map(({ body }) => recusa(body)?.codigo);

      expect(codigos.filter((codigo) => !codigo)).toHaveLength(1);
      expect(codigos).toContain('EMAIL_JA_CADASTRADO');
      expect(await contas()).toBe(2);
    });

    it('a senha não fica legível no banco', async () => {
      await cadastrar();
      const linhas = await banco.query<object[]>('SELECT * FROM proprietario');

      expect(linhas).toHaveLength(2);
      expect(JSON.stringify(linhas)).not.toContain(RITA.senha);
    });
  });

  describe('perfil', () => {
    const editar = (mudanca: object, cookie = ana.cookie) =>
      enviar<{ editarPerfil: PerfilRecebido }>(
        app,
        EDITAR,
        { dados: { nome: 'Ana', ...mudanca } },
        cookie,
      );
    const perfil = async (cookie = ana.cookie) => {
      const { data } = await enviar<{ meuPerfil: PerfilRecebido }>(
        app,
        MEU_PERFIL,
        {},
        cookie,
      );
      return data!.meuPerfil;
    };

    it('a conta que já existia tem o perfil só com nome e e-mail', async () => {
      expect(await perfil()).toEqual({
        nome: 'Ana',
        email: 'ana@example.com',
        telefone: null,
        apresentacao: null,
        foto: null,
      });
    });

    it('CA10: grava os dados e muda o nome de quem está logado', async () => {
      const foto = await enviarFoto(app, ana.cookie);
      const novos = {
        nome: 'Ana Souza',
        telefone: '(31) 3333-0000',
        apresentacao: 'Olá.\n\nAlugo há anos.',
        foto,
      };
      const { data } = await editar(novos);

      expect(data!.editarPerfil).toEqual({
        ...novos,
        email: 'ana@example.com',
        telefone: '3133330000',
        foto: { id: foto, url: `/fotos/${foto}` },
      });
      expect(await perfil()).toEqual(data!.editarPerfil);
      await expect(
        enviar(app, '{ eu { nome } }', {}, ana.cookie),
      ).resolves.toEqual({ data: { eu: { nome: 'Ana Souza' } } });
    });

    it('CA10: o e-mail não pode ser alterado', async () => {
      const { errors } = await editar({ email: 'outra@example.com' });

      expect(errors![0].message).toContain('"email" is not defined');
    });

    it('opcional não enviado fica vazio', async () => {
      const foto = await enviarFoto(app, ana.cookie);
      await editar({ telefone: '3133330000', apresentacao: 'Olá', foto });
      await editar({});

      expect(await perfil()).toMatchObject({
        telefone: null,
        apresentacao: null,
        foto: null,
      });
    });

    it('CA11: troca a foto, mantém ao salvar de novo e remove', async () => {
      const [primeira, segunda] = [
        await enviarFoto(app, ana.cookie),
        await enviarFoto(app, ana.cookie),
      ];
      const idDaFoto = async (foto: string | null) =>
        (await editar({ foto })).data!.editarPerfil.foto?.id;

      expect(await idDaFoto(primeira)).toBe(primeira);
      expect(await idDaFoto(primeira)).toBe(primeira);
      expect(await idDaFoto(segunda)).toBe(segunda);
      expect(await idDaFoto(null)).toBeUndefined();
    });

    it('CA09: recusa a foto de outro proprietário e não grava nada', async () => {
      const beto = await criarDono(app, 'Beto');
      const dela = await enviarFoto(app, ana.cookie);
      await editar({ foto: dela });
      const dele = await enviarFoto(app, beto.cookie);
      const resposta = await editar({ nome: 'Trocado', foto: dele });

      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'foto' }],
      });
      expect(await perfil()).toMatchObject({ nome: 'Ana', foto: { id: dela } });
      expect((await perfil(beto.cookie)).foto).toBeNull();
    });

    it('duas edições simultâneas não deixam duas fotos no perfil', async () => {
      const fotos = [
        await enviarFoto(app, ana.cookie),
        await enviarFoto(app, ana.cookie),
      ];
      const respostas = await Promise.all(
        fotos.map((foto) => editar({ foto })),
      );

      expect(respostas.flatMap(({ errors }) => errors ?? [])).toEqual([]);
      expect(fotos).toContain((await perfil()).foto!.id);
    });

    it('só altera o perfil de quem está logado', async () => {
      const beto = await criarDono(app, 'Beto');
      await editar({ nome: 'Ana Souza', apresentacao: 'Olá' });

      expect(await perfil(beto.cookie)).toMatchObject({
        nome: 'Beto',
        apresentacao: null,
      });
    });
  });
});
