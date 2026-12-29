import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Foto } from '../src/foto/foto.entity.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import {
  criarDono,
  enviar,
  ENTRAR,
  lerCookie,
  limparBanco,
  pedir,
  postarFoto,
  recusa,
  SENHA,
  subirApp,
  type Dono,
} from './apoio.js';

const EU = '{ eu { id nome } }';
const SAIR = 'mutation { sair }';
const MEUS_IMOVEIS = '{ meusImoveis { total } }';
const DADOS = `{ tipo: CASA, cep: "01000000", logradouro: "Rua A", numero: "1",
  bairro: "Centro", cidade: "São Paulo", uf: "SP", valorAluguel: "1000", fotos: [] }`;
const ID = '"00000000-0000-4000-8000-000000000000"';

/** Toda operação que exige login. Operação nova do proprietário entra aqui. */
const DO_PROPRIETARIO = {
  meusImoveis: MEUS_IMOVEIS,
  meusMunicipios: '{ meusMunicipios { cidade } }',
  meuImovel: `{ meuImovel(id: ${ID}) { id } }`,
  candidatos: '{ candidatos { total } }',
  imoveisComCandidatos: '{ imoveisComCandidatos { id } }',
  candidatosPorImovel: '{ candidatosPorImovel { total } }',
  cadastrarImovel: `mutation { cadastrarImovel(dados: ${DADOS}) { id } }`,
  editarImovel: `mutation { editarImovel(id: ${ID}, dados: ${DADOS}) { id } }`,
  inativarImovel: `mutation { inativarImovel(id: ${ID}) { id } }`,
  reativarImovel: `mutation { reativarImovel(id: ${ID}) { id } }`,
  meuPerfil: '{ meuPerfil { nome } }',
  editarPerfil: 'mutation { editarPerfil(dados: { nome: "X" }) { nome } }',
  notificacoes: '{ notificacoes { id } }',
  notificacoesNaoLidas: '{ notificacoesNaoLidas }',
  marcarNotificacoesComoLidas: `mutation { marcarNotificacoesComoLidas(ids: [${ID}]) }`,
  conversas: '{ conversas { total } }',
  mensagensNaoLidas: '{ mensagensNaoLidas }',
  marcarConversaComoLida: `mutation { marcarConversaComoLida(conversaId: ${ID}, ate: 1) }`,
  conversa: `{ conversa(id: ${ID}) { id } }`,
  conversaComProprietario: `{ conversaComProprietario(imovelId: ${ID}) { conversaId } }`,
  conversaComCandidato: `{ conversaComCandidato(candidatoId: ${ID}) { conversaId } }`,
  mensagens: `{ mensagens(conversaId: ${ID}) { numero } }`,
  iniciarConversaComProprietario: `mutation { iniciarConversaComProprietario(imovelId: ${ID}, dados: { texto: "Oi" }) }`,
  iniciarConversaComCandidato: `mutation { iniciarConversaComCandidato(candidatoId: ${ID}, dados: { texto: "Oi" }) }`,
  enviarMensagem: `mutation { enviarMensagem(conversaId: ${ID}, dados: { texto: "Oi" }) }`,
};
const PUBLICAS = [
  'anuncio',
  'anuncios',
  'cadastrarProprietario',
  'entrar',
  'eu',
  'municipiosAnunciados',
  'registrarInteresse',
  'sair',
  'saude',
];

describe('Sessão (e2e)', () => {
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

  const entrar = (email: string, senha: string) =>
    pedir(app, ENTRAR, { dados: { email, senha } });

  it('CA01: entra com e-mail e senha corretos', async () => {
    const resposta = await entrar(' ANA@example.com ', SENHA);

    expect(resposta.body).toEqual({
      data: { entrar: { id: ana.id, nome: 'Ana' } },
    });
    const cookie = lerCookie(resposta.headers);
    await expect(enviar(app, EU, {}, cookie)).resolves.toEqual({
      data: { eu: { id: ana.id, nome: 'Ana' } },
    });
  });

  it('protege o cookie do JavaScript e de outros sites', async () => {
    const { headers } = await entrar(ana.email, SENHA);
    const [cookie] = headers['set-cookie'] as unknown as string[];

    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
  });

  it('CA02: recusa e-mail inexistente e senha errada com a mesma resposta', async () => {
    const semConta = await entrar('ninguem@example.com', SENHA);
    const senhaErrada = await entrar(ana.email, 'outra');

    expect(recusa(semConta.body)?.codigo).toBe('CREDENCIAIS_INVALIDAS');
    expect(recusa(senhaErrada.body)).toEqual(recusa(semConta.body));
    expect(lerCookie(semConta.headers)).toBe('');
    expect(lerCookie(senhaErrada.headers)).toBe('');
  });

  it('recusa quem ainda não tem senha', async () => {
    await banco.query('UPDATE proprietario SET senha_hash = NULL');

    expect(recusa((await entrar(ana.email, SENHA)).body)?.codigo).toBe(
      'CREDENCIAIS_INVALIDAS',
    );
  });

  it('recusa login sem e-mail e sem senha apontando os campos', async () => {
    expect(recusa((await entrar(' ', '')).body)).toMatchObject({
      codigo: 'DADOS_INVALIDOS',
      campos: [{ campo: 'email' }, { campo: 'senha' }],
    });
  });

  it.each(Object.entries(DO_PROPRIETARIO))(
    'CA04: exige login em %s',
    async (_nome, operacao) => {
      for (const cookie of ['', 'aluguel_sessao=inventado']) {
        const resposta = await enviar(app, operacao, {}, cookie);
        expect(recusa(resposta)?.codigo).toBe('NAO_AUTENTICADO');
      }
      expect(await banco.getRepository(Imovel).count()).toBe(0);
    },
  );

  it('CA04: toda operação que não é pública está na lista acima', async () => {
    type Tipo = { fields: { name: string }[] };
    const { data } = await enviar<{
      __schema: { queryType: Tipo; mutationType: Tipo };
    }>(
      app,
      '{ __schema { queryType { fields { name } } mutationType { fields { name } } } }',
    );
    const { queryType, mutationType } = data!.__schema;
    const restritas = [...queryType.fields, ...mutationType.fields]
      .map(({ name }) => name)
      .filter((nome) => !PUBLICAS.includes(nome));

    expect(restritas.sort()).toEqual(Object.keys(DO_PROPRIETARIO).sort());
  });

  it('CA04: exige login para enviar foto', async () => {
    const resposta = await postarFoto(app, '').expect(401);

    expect(resposta.body).toMatchObject({ codigo: 'NAO_AUTENTICADO' });
    expect(await banco.getRepository(Foto).count()).toBe(0);
  });

  it('sem login, "eu" é nulo e não é erro', async () => {
    await expect(enviar(app, EU)).resolves.toEqual({ data: { eu: null } });
  });

  it('CA06: sair encerra a sessão também na API', async () => {
    const saida = await pedir(app, SAIR, {}, ana.cookie);

    expect(lerCookie(saida.headers)).toBe('aluguel_sessao=');
    const resposta = await enviar(app, MEUS_IMOVEIS, {}, ana.cookie);
    expect(recusa(resposta)?.codigo).toBe('NAO_AUTENTICADO');
  });

  it('CA06: sair encerra só o login deste navegador', async () => {
    const outro = lerCookie((await entrar(ana.email, SENHA)).headers);
    await enviar(app, SAIR, {}, ana.cookie);

    expect((await enviar(app, MEUS_IMOVEIS, {}, outro)).errors).toBeUndefined();
  });

  it('CA07: a sessão vale 8 horas', async () => {
    const [{ horas }] = await banco.query<{ horas: string }[]>(
      'SELECT extract(epoch FROM expira_em - now()) / 3600 AS horas FROM sessao',
    );
    expect(Number(horas)).toBeCloseTo(8, 1);

    await banco.query("UPDATE sessao SET expira_em = now() - interval '1 s'");
    const resposta = await enviar(
      app,
      DO_PROPRIETARIO.cadastrarImovel,
      {},
      ana.cookie,
    );

    expect(recusa(resposta)?.codigo).toBe('NAO_AUTENTICADO');
    expect(await banco.getRepository(Imovel).count()).toBe(0);
  });

  it('CA08: nem a senha nem o token ficam legíveis no banco', async () => {
    const linhas = await banco.query<object[]>(
      'SELECT * FROM proprietario, sessao',
    );
    const conteudo = JSON.stringify(linhas);

    expect(linhas).toHaveLength(1);
    expect(conteudo).not.toContain(SENHA);
    expect(conteudo).not.toContain(ana.cookie.split('=')[1]);
  });

  it('CA08: nenhum tipo de resposta tem senha', async () => {
    const { data } = await enviar<{
      __schema: {
        types: { kind: string; fields: { name: string }[] | null }[];
      };
    }>(app, '{ __schema { types { kind fields { name } } } }');
    const campos = data!.__schema.types.flatMap(({ fields }) =>
      (fields ?? []).map(({ name }) => name),
    );

    expect(campos).toContain('valorAluguel');
    expect(campos.filter((nome) => /senha|hash|token/i.test(nome))).toEqual([]);
  });
});
