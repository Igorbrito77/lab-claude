import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Conversa } from '../src/conversa/conversa.entity.js';
import { Mensagem } from '../src/conversa/mensagem.entity.js';
import { Foto } from '../src/foto/foto.entity.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import { TipoImovel } from '../src/imovel/tipo-imovel.enum.js';
import { Interesse } from '../src/interesse/interesse.entity.js';
import { Proprietario } from '../src/proprietario/proprietario.entity.js';
import {
  criarDono,
  ENTRAR,
  enviar,
  lerCookie,
  limparBanco,
  pedir,
  recusa,
  SENHA,
  subirApp,
  type Dono,
} from './apoio.js';

const INICIAR = `mutation ($imovelId: ID!, $texto: String!) {
  iniciada: iniciarConversaComProprietario(imovelId: $imovelId, dados: { texto: $texto })
}`;
const INICIAR_COM_CANDIDATO = `mutation ($candidatoId: ID!, $texto: String!) {
  iniciada: iniciarConversaComCandidato(candidatoId: $candidatoId, dados: { texto: $texto })
}`;
const ENVIAR = `mutation ($id: ID!, $texto: String!) {
  enviarMensagem(conversaId: $id, dados: { texto: $texto })
}`;
const CONVERSA = `query ($id: ID!) {
  conversa(id: $id) {
    id outro { nome foto { url } }
  }
}`;
const MENSAGENS = `query ($id: ID!, $antesDe: Int, $depoisDe: Int) {
  mensagens(conversaId: $id, antesDe: $antesDe, depoisDe: $depoisDe) { numero texto criadaEm minha }
}`;
const COM_PROPRIETARIO = `query ($imovelId: ID!) {
  inicio: conversaComProprietario(imovelId: $imovelId) { conversaId outro { nome foto { url } } }
}`;
const COM_CANDIDATO = `query ($candidatoId: ID!) {
  inicio: conversaComCandidato(candidatoId: $candidatoId) { conversaId outro { nome foto { url } } }
}`;
const REGISTRAR = `mutation ($imovelId: ID!, $dados: DadosInteresseInput!) {
  registrarInteresse(imovelId: $imovelId, dados: $dados)
}`;
const CANDIDATOS = '{ candidatos { itens { id temConta } } }';
const CONVERSAS = `query ($pagina: Int) {
  conversas(pagina: $pagina) {
    itens { id naoLidas outro { nome } ultimaMensagem { trecho criadaEm minha } }
    total pagina paginas
  }
}`;
const MARCAR = `mutation ($id: ID!, $ate: Int!) { marcarConversaComoLida(conversaId: $id, ate: $ate) }`;
const CONTAGENS = '{ mensagensNaoLidas notificacoesNaoLidas }';
const INEXISTENTE = '00000000-0000-4000-8000-000000000000';

type MensagemVista = Pick<Mensagem, 'numero' | 'texto' | 'minha'> & {
  criadaEm: string;
};

interface Inicio {
  conversaId: string | null;
  outro: { nome: string; foto: { url: string } | null };
}

interface Lista {
  itens: {
    id: string;
    naoLidas: number;
    outro: { nome: string };
    ultimaMensagem: { trecho: string; minha: boolean };
  }[];
  total: number;
  pagina: number;
  paginas: number;
}

describe('Conversas (e2e, spec 009)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;
  let pancho: Dono;
  let rita: Dono;
  let caio: Dono;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
    await limparBanco(app);
    pancho = await criarDono(app, 'Pancho');
    rita = await criarDono(app, 'Rita');
    caio = await criarDono(app, 'Caio');
    await banco
      .getRepository(Proprietario)
      .update([pancho.id, rita.id], { telefone: '31999990000' });
  });

  beforeEach(() => banco.query('TRUNCATE conversa, imovel, foto CASCADE'));

  afterAll(() => app?.close());

  /** Direto no banco: aqui o cadastro em si não está em teste. */
  async function criarImovel(
    dono: Dono = pancho,
    bairro = 'Campeche',
  ): Promise<string> {
    const { id } = await banco.getRepository(Imovel).save({
      proprietarioId: dono.id,
      tipo: TipoImovel.CASA,
      cep: '88000000',
      logradouro: 'Rua A',
      numero: '1',
      bairro,
      cidade: 'Florianópolis',
      uf: 'SC',
      valorAluguel: '1000.00',
      enderecoChave: `${dono.nome} ${bairro}`,
    });
    return id;
  }

  const iniciar = (
    { cookie }: Dono,
    imovelId: string,
    texto = 'Aceita gato?',
  ) => enviar<{ iniciada: string }>(app, INICIAR, { imovelId, texto }, cookie);
  const iniciarComCandidato = (
    { cookie }: Dono,
    candidatoId: string,
    texto = 'Vamos marcar uma visita?',
  ) =>
    enviar<{ iniciada: string }>(
      app,
      INICIAR_COM_CANDIDATO,
      { candidatoId, texto },
      cookie,
    );
  const mandar = ({ cookie }: Dono, id: string, texto = 'Oi') =>
    enviar<{ enviarMensagem: boolean }>(app, ENVIAR, { id, texto }, cookie);
  const abrir = ({ cookie }: Dono, id: string) =>
    enviar<{ conversa: object }>(app, CONVERSA, { id }, cookie);
  const pedirMensagens = ({ cookie }: Dono, id: string, trecho: object = {}) =>
    enviar<{ mensagens: MensagemVista[] }>(
      app,
      MENSAGENS,
      { id, ...trecho },
      cookie,
    );
  const ler = async (quem: Dono, id: string, trecho: object = {}) =>
    (await pedirMensagens(quem, id, trecho)).data!.mensagens;
  const comProprietario = ({ cookie }: Dono, imovelId: string) =>
    enviar<{ inicio: Inicio }>(app, COM_PROPRIETARIO, { imovelId }, cookie);
  const comCandidato = ({ cookie }: Dono, candidatoId: string) =>
    enviar<{ inicio: Inicio }>(app, COM_CANDIDATO, { candidatoId }, cookie);
  /** Pela API, com login ou sem, e devolve o id do pedido. */
  async function pedirParaAlugar(
    imovelId: string,
    quem?: Dono,
    email = 'rita@example.com',
  ): Promise<string> {
    const dados = { nome: 'Rita Lima', telefone: '31999990000', email };
    await enviar(app, REGISTRAR, { imovelId, dados }, quem?.cookie);
    const { id } = await banco
      .getRepository(Interesse)
      .findOneByOrFail({ imovelId, email });
    return id;
  }

  const listar = async ({ cookie }: Dono, pagina?: number) =>
    (await enviar<{ conversas: Lista }>(app, CONVERSAS, { pagina }, cookie))
      .data!.conversas;
  const marcar = ({ cookie }: Dono, id: string, ate: number) =>
    enviar<{ marcarConversaComoLida: number }>(
      app,
      MARCAR,
      { id, ate },
      cookie,
    );
  const naoLidas = async ({ cookie }: Pick<Dono, 'cookie'>) =>
    (
      await enviar<{ mensagensNaoLidas: number; notificacoesNaoLidas: number }>(
        app,
        CONTAGENS,
        {},
        cookie,
      )
    ).data!;

  async function criarConversa(quem = rita, imovelId?: string) {
    const { data } = await iniciar(quem, imovelId ?? (await criarImovel()));
    return data!.iniciada;
  }
  /** Entre o Pancho e uma conta nova, que manda a mensagem. Direto no banco, porque é só o cenário. */
  async function criarConversaComConta(nome: string): Promise<void> {
    const conta = await banco.getRepository(Proprietario).save({
      nome,
      email: `${nome.toLowerCase().replace(' ', '')}@example.com`,
    });
    const [primeiraId, segundaId] = [conta.id, pancho.id].sort();
    const { id } = await banco
      .getRepository(Conversa)
      .save({ primeiraId, segundaId, ultimoNumero: 1 });
    await banco.getRepository(Mensagem).insert({
      conversaId: id,
      numero: 1,
      autorId: conta.id,
      texto: 'Aceita gato?',
    });
  }
  /** Direto no banco, porque pela API o limite por minuto impediria. */
  async function encher(id: string, ate: number): Promise<void> {
    await banco.getRepository(Mensagem).insert(
      Array.from({ length: ate - 1 }, (_, indice) => ({
        conversaId: id,
        numero: indice + 2,
        autorId: indice % 2 ? rita.id : pancho.id,
        texto: `Mensagem ${indice + 2}`,
        criadaEm: new Date('2026-12-01T12:00:00Z'),
      })),
    );
    await banco.getRepository(Conversa).update({ id }, { ultimoNumero: ate });
  }
  const contar = () => banco.getRepository(Mensagem).count();
  const numeros = (mensagens: MensagemVista[]) =>
    mensagens.map(({ numero }) => numero);
  const de = (primeiro: number, ultimo: number) =>
    Array.from({ length: ultimo - primeiro + 1 }, (_, i) => primeiro + i);

  describe('começar', () => {
    it('CA05: a conversa só existe depois da primeira mensagem', async () => {
      const casa = await criarImovel();
      expect(await listar(pancho)).toEqual({
        itens: [],
        total: 0,
        pagina: 1,
        paginas: 1,
      });
      expect((await comProprietario(rita, casa)).data).toEqual({
        inicio: { conversaId: null, outro: { nome: 'Pancho', foto: null } },
      });
      expect(await banco.getRepository(Conversa).count()).toBe(0);

      const id = await criarConversa(rita, casa);
      expect((await comProprietario(rita, casa)).data!.inicio.conversaId).toBe(
        id,
      );
      expect(
        (await comProprietario(caio, casa)).data!.inicio.conversaId,
      ).toBeNull();
      expect(recusa(await comProprietario(pancho, casa))?.codigo).toBe(
        'CONVERSA_NO_PROPRIO_IMOVEL',
      );
      expect((await listar(pancho)).itens).toMatchObject([
        { id, outro: { nome: 'Rita' } },
      ]);
    });

    it('as mesmas duas pessoas têm uma conversa só, por qualquer imóvel e de qualquer lado', async () => {
      const casa = await criarImovel();
      const primeira = await criarConversa(rita, casa);
      const outroDoPancho = await criarImovel(pancho, 'Lapa');
      const daRita = await criarImovel(rita, 'Trindade');
      const deOutro = await criarConversa(caio, casa);

      expect(deOutro).not.toBe(primeira);
      expect(
        (await iniciar(rita, outroDoPancho, 'E cachorro?')).data!.iniciada,
      ).toBe(primeira);
      expect((await iniciar(pancho, daRita, 'Pode')).data!.iniciada).toBe(
        primeira,
      );
      expect(
        (await comProprietario(pancho, daRita)).data!.inicio.conversaId,
      ).toBe(primeira);
      expect((await listar(pancho)).total).toBe(2);
      expect(
        (await ler(rita, primeira)).map(({ numero, texto }) => [numero, texto]),
      ).toEqual([
        [1, 'Aceita gato?'],
        [2, 'E cachorro?'],
        [3, 'Pode'],
      ]);
    });

    it('CA06: duas primeiras mensagens ao mesmo tempo viram uma conversa só', async () => {
      const casa = await criarImovel();
      const respostas = await Promise.all(
        ['a', 'b', 'c', 'd'].map((texto) => iniciar(rita, casa, texto)),
      );
      const ids = new Set(respostas.map(({ data }) => data?.iniciada));

      expect(ids.size).toBe(1);
      const mensagens = await ler(rita, [...ids][0]!);
      expect(numeros(mensagens)).toEqual([1, 2, 3, 4]);
      expect(mensagens.map(({ texto }) => texto).sort()).toEqual([
        'a',
        'b',
        'c',
        'd',
      ]);
    });

    it('CA07: recusa imóvel inativo, inexistente e o próprio, e não grava nada', async () => {
      const casa = await criarImovel();
      const inativo = await criarImovel(pancho, 'Lapa');
      await banco.getRepository(Imovel).update(inativo, { ativo: false });

      const codigos = [];
      for (const [quem, id] of [
        [rita, inativo],
        [rita, INEXISTENTE],
        [rita, 'abc'],
        [pancho, casa],
      ] as const) {
        codigos.push(recusa(await iniciar(quem, id))?.codigo);
      }
      expect(codigos).toEqual([
        'IMOVEL_INDISPONIVEL',
        'IMOVEL_INDISPONIVEL',
        'IMOVEL_INDISPONIVEL',
        'CONVERSA_NO_PROPRIO_IMOVEL',
      ]);
      expect(await banco.getRepository(Conversa).count()).toBe(0);
    });
  });

  describe('do proprietário com o candidato', () => {
    it('com quem pediu logado, ele começa a conversa, que é a mesma dos dois lados', async () => {
      const casa = await criarImovel();
      const retrato = await banco.getRepository(Foto).save({
        proprietarioId: rita.id,
        tipo: 'image/jpeg',
        dePerfil: true,
      });
      const candidato = await pedirParaAlugar(casa, rita);
      expect((await enviar(app, CANDIDATOS, {}, pancho.cookie)).data).toEqual({
        candidatos: { itens: [{ id: candidato, temConta: true }] },
      });
      // O nome é o da conta, e não o que foi digitado no pedido.
      const outro = {
        nome: 'Rita',
        foto: { url: `/fotos/${retrato.id}` },
      };
      expect((await comCandidato(pancho, candidato)).data).toEqual({
        inicio: { conversaId: null, outro },
      });

      const id = (await iniciarComCandidato(pancho, candidato)).data!.iniciada;
      expect((await comCandidato(pancho, candidato)).data).toEqual({
        inicio: { conversaId: id, outro },
      });
      expect((await iniciar(rita, casa, 'Vamos')).data!.iniciada).toBe(id);
      expect((await ler(rita, id)).map(({ minha }) => minha)).toEqual([
        false,
        true,
      ]);
    });

    it('sem login no pedido não há conversa, mesmo que o e-mail seja o de uma conta', async () => {
      const candidato = await pedirParaAlugar(
        await criarImovel(),
        undefined,
        rita.email,
      );

      expect((await enviar(app, CANDIDATOS, {}, pancho.cookie)).data).toEqual({
        candidatos: { itens: [{ id: candidato, temConta: false }] },
      });
      for (const resposta of [
        await comCandidato(pancho, candidato),
        await iniciarComCandidato(pancho, candidato),
      ]) {
        expect(recusa(resposta)?.codigo).toBe('CANDIDATO_SEM_CONTA');
      }
      expect(await banco.getRepository(Conversa).count()).toBe(0);
    });

    it('o candidato de outro dono é igual a um que não existe', async () => {
      const candidato = await pedirParaAlugar(await criarImovel(), rita);
      const tentar = async (id: string) =>
        [await comCandidato(caio, id), await iniciarComCandidato(caio, id)].map(
          (resposta) => recusa(resposta),
        );
      const alheio = await tentar(candidato);

      expect(alheio.map((erro) => erro?.codigo)).toEqual(
        Array(2).fill('CANDIDATO_NAO_ENCONTRADO'),
      );
      expect(await tentar(INEXISTENTE)).toEqual(alheio);
      expect(await tentar('abc')).toEqual(alheio);
      expect(await banco.getRepository(Conversa).count()).toBe(0);
    });

    it('imóvel inativado não impede a conversa com quem o pediu', async () => {
      const casa = await criarImovel();
      const candidato = await pedirParaAlugar(casa, rita);
      await banco.getRepository(Imovel).update(casa, { ativo: false });

      expect(
        (await iniciarComCandidato(pancho, candidato)).errors,
      ).toBeUndefined();
    });
  });

  describe('conversar', () => {
    it('CA08: os dois veem as mesmas mensagens em ordem, cada um com as suas', async () => {
      const id = await criarConversa();
      await mandar(pancho, id, 'Aceito.\nQuantos são?');
      const daRita = await ler(rita, id);

      expect(daRita).toEqual([
        {
          numero: 1,
          texto: 'Aceita gato?',
          minha: true,
          criadaEm: expect.any(String) as string,
        },
        {
          numero: 2,
          texto: 'Aceito.\nQuantos são?',
          minha: false,
          criadaEm: expect.any(String) as string,
        },
      ]);
      expect((await ler(pancho, id)).map(({ minha }) => minha)).toEqual([
        false,
        true,
      ]);
    });

    it('CA08, CA25: cada um vê o nome e a foto do outro, sem contato', async () => {
      const retrato = await banco.getRepository(Foto).save({
        proprietarioId: pancho.id,
        tipo: 'image/jpeg',
        dePerfil: true,
      });
      const id = await criarConversa();

      expect((await abrir(rita, id)).data).toEqual({
        conversa: {
          id,
          outro: { nome: 'Pancho', foto: { url: `/fotos/${retrato.id}` } },
        },
      });
      expect((await abrir(pancho, id)).data).toEqual({
        conversa: { id, outro: { nome: 'Rita', foto: null } },
      });
    });

    it('CA25: nenhum tipo da conversa tem e-mail, telefone ou id de conta', async () => {
      const { data } = await enviar<{
        __schema: { types: { name: string; fields: { name: string }[] }[] };
      }>(app, '{ __schema { types { name fields { name } } } }');
      const campos = (nome: string) =>
        data!.__schema.types
          .find(({ name }) => name === nome)!
          .fields.map(({ name }) => name)
          .sort();

      expect(campos('Participante')).toEqual(['foto', 'nome']);
      expect(campos('Mensagem')).toEqual([
        'criadaEm',
        'minha',
        'numero',
        'texto',
      ]);
      expect(campos('InicioDeConversa')).toEqual(['conversaId', 'outro']);
    });

    it('CA10: recusa a vazia e a de 1001 caracteres, e grava a de 1000', async () => {
      const casa = await criarImovel();
      const id = await criarConversa(rita, casa);
      const invalidas = [
        await mandar(rita, id, ' \n '),
        await mandar(rita, id, 'a'.repeat(1001)),
        await iniciar(rita, casa, ' '),
      ];

      expect(invalidas.map((resposta) => recusa(resposta))).toMatchObject([
        {
          codigo: 'DADOS_INVALIDOS',
          campos: [{ campo: 'texto', mensagem: 'Campo obrigatório' }],
        },
        {
          codigo: 'DADOS_INVALIDOS',
          campos: [{ campo: 'texto', mensagem: 'Use até 1000 caracteres' }],
        },
        { codigo: 'DADOS_INVALIDOS' },
      ]);
      expect(await contar()).toBe(1);

      await mandar(rita, id, 'a'.repeat(1000));
      expect((await ler(rita, id))[1].texto).toHaveLength(1000);
    });

    it('CA10: conta os emojis como o banco, e nenhum texto chega a falhar na gravação', async () => {
      const id = await criarConversa();
      // Um coração vermelho são dois caracteres: o símbolo e um invisível, que o põe em cores.
      expect(recusa(await mandar(rita, id, '❤️'.repeat(501)))).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo: 'texto', mensagem: 'Use até 1000 caracteres' }],
      });
      expect(await contar()).toBe(1);

      const cheias = ['❤️'.repeat(500), '🏠'.repeat(1000)];
      for (const texto of cheias) await mandar(rita, id, texto);
      const [, ...gravadas] = await ler(rita, id);
      expect(gravadas.map(({ texto }) => texto)).toEqual(cheias);
    });

    it('CA12: 70 mensagens vêm de 30 em 30, sem repetir nem pular, com uma chegando no meio', async () => {
      const id = await criarConversa();
      await encher(id, 70);
      const ultimas = await ler(rita, id);
      await mandar(pancho, id, 'Chegou agora');
      const anteriores = await ler(rita, id, { antesDe: 41 });
      const primeiras = await ler(rita, id, { antesDe: 11 });

      expect(numeros(ultimas)).toEqual(de(41, 70));
      expect(numeros(anteriores)).toEqual(de(11, 40));
      expect(numeros(primeiras)).toEqual(de(1, 10));
      expect(await ler(rita, id, { depoisDe: 70 })).toMatchObject([
        { numero: 71, texto: 'Chegou agora' },
      ]);
    });

    it('RN29: depois de um número vêm no máximo 30, a partir da mais antiga', async () => {
      const id = await criarConversa();
      await encher(id, 70);

      expect(numeros(await ler(rita, id, { depoisDe: 0 }))).toEqual(de(1, 30));
      expect(numeros(await ler(rita, id, { depoisDe: 60 }))).toEqual(
        de(61, 70),
      );
      expect(await ler(rita, id, { depoisDe: 70 })).toEqual([]);
      for (const trecho of [
        { antesDe: 10, depoisDe: 5 },
        { antesDe: 0 },
        { depoisDe: -1 },
      ]) {
        expect(recusa(await pedirMensagens(rita, id, trecho))?.codigo).toBe(
          'DADOS_INVALIDOS',
        );
      }
    });

    it('CA14: imóvel inativado continua com a conversa, e os dois ainda escrevem', async () => {
      const casa = await criarImovel();
      const id = await criarConversa(rita, casa);
      await banco.getRepository(Imovel).update(casa, { ativo: false });
      await mandar(rita, id);
      await mandar(pancho, id);

      expect(await ler(pancho, id)).toHaveLength(3);
      expect((await comProprietario(rita, casa)).data!.inicio.conversaId).toBe(
        id,
      );
      expect(recusa(await comProprietario(caio, casa))?.codigo).toBe(
        'IMOVEL_INDISPONIVEL',
      );
    });
  });

  describe('leitura e contagem', () => {
    it('CA16: soma as não lidas de todas as conversas, sem mexer no sino', async () => {
      const daRita = await criarConversa();
      await mandar(rita, daRita);
      await mandar(rita, daRita);
      await criarConversa(caio, await criarImovel(pancho, 'Lapa'));
      await mandar(pancho, daRita, 'Não conta para quem envia');

      expect(await naoLidas(pancho)).toEqual({
        mensagensNaoLidas: 4,
        notificacoesNaoLidas: 0,
      });
      expect(await naoLidas(rita)).toMatchObject({ mensagensNaoLidas: 1 });
      expect(await naoLidas(caio)).toMatchObject({ mensagensNaoLidas: 0 });

      await banco.query('TRUNCATE mensagem');
      await encher(daRita, 202);
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 100 });
    });

    it('CA17: a leitura devolve o que sobra e vale para a conta, em outro login', async () => {
      const lida = await criarConversa();
      await criarConversa(caio, await criarImovel(pancho, 'Lapa'));

      expect((await marcar(pancho, lida, 1)).data).toEqual({
        marcarConversaComoLida: 1,
      });
      const outroLogin = await pedir(app, ENTRAR, {
        dados: { email: pancho.email, senha: SENHA },
      });
      expect(
        await naoLidas({ cookie: lerCookie(outroLogin.headers) }),
      ).toMatchObject({ mensagensNaoLidas: 1 });
    });

    it('CA20: marcar até a última inclui as que a tela não carregou', async () => {
      const id = await criarConversa();
      await encher(id, 90);
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 45 });
      const mostradas = await ler(pancho, id);
      expect(mostradas).toHaveLength(30);

      await marcar(pancho, id, mostradas.at(-1)!.numero);
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 0 });
      expect(await naoLidas(rita)).toMatchObject({ mensagensNaoLidas: 45 });
    });

    it('RN20: a que chega depois continua não lida, e marcar menos não desmarca', async () => {
      const id = await criarConversa();
      await marcar(pancho, id, 999);
      await mandar(rita, id);
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 1 });

      await marcar(pancho, id, 2);
      await marcar(pancho, id, 1);
      await marcar(pancho, id, -5);
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 0 });
    });
  });

  describe('lista', () => {
    it('CA21: junta as que recebeu e as que começou, 10 por página, da mais nova à mais antiga', async () => {
      const primeira = await criarConversa();
      for (let numero = 1; numero <= 10; numero++) {
        await criarConversaComConta(`Conta ${numero}`);
      }
      await criarConversa(pancho, await criarImovel(caio, 'Lapa'));
      const [uma, duas] = [await listar(pancho), await listar(pancho, 2)];

      expect(uma).toMatchObject({ total: 12, pagina: 1, paginas: 2 });
      expect([...uma.itens, ...duas.itens]).toMatchObject([
        {
          outro: { nome: 'Caio' },
          ultimaMensagem: { trecho: 'Aceita gato?', minha: true },
          naoLidas: 0,
        },
        ...Array.from({ length: 10 }, (_, posicao) => ({
          outro: { nome: `Conta ${10 - posicao}` },
          ultimaMensagem: { minha: false },
          naoLidas: 1,
        })),
        { id: primeira, outro: { nome: 'Rita' } },
      ]);
      expect(uma.itens).toHaveLength(10);
      expect(duas.itens).toHaveLength(2);

      await mandar(rita, primeira, `Oi 😀${'a'.repeat(200)}`);
      const [topo] = (await listar(pancho)).itens;
      expect(topo).toMatchObject({ id: primeira, naoLidas: 2 });
      expect([...topo.ultimaMensagem.trecho]).toHaveLength(120);
    });

    it('RN29: depois da última vem a última, e página 0 é recusada', async () => {
      await criarConversa();
      expect(await listar(rita, 9)).toMatchObject({ pagina: 1, total: 1 });
      expect(
        recusa(await enviar(app, CONVERSAS, { pagina: 0 }, rita.cookie))
          ?.codigo,
      ).toBe('DADOS_INVALIDOS');
    });
  });

  describe('proteção', () => {
    it('CA24: para um terceiro, é igual a uma que não existe, e nada é gravado', async () => {
      const id = await criarConversa();
      const tentar = async (alvo: string) =>
        [
          await abrir(caio, alvo),
          await pedirMensagens(caio, alvo),
          await mandar(caio, alvo),
          await marcar(caio, alvo, 1),
        ].map((resposta) => recusa(resposta));
      const alheia = await tentar(id);

      expect(alheia.map((erro) => erro?.codigo)).toEqual(
        Array(4).fill('CONVERSA_NAO_ENCONTRADA'),
      );
      expect(await tentar(INEXISTENTE)).toEqual(alheia);
      expect(await tentar('abc')).toEqual(alheia);
      expect(await contar()).toBe(1);
      expect((await listar(caio)).total).toBe(0);
      expect(await naoLidas(caio)).toMatchObject({ mensagensNaoLidas: 0 });
      expect(await naoLidas(pancho)).toMatchObject({ mensagensNaoLidas: 1 });
    });

    it('CA26: recusa a 21ª mensagem em um minuto, somando as conversas da conta', async () => {
      const primeira = await criarConversa();
      const segunda = await criarConversa(rita, await criarImovel(caio));
      for (let enviadas = 2; enviadas < 20; enviadas++) {
        await mandar(rita, enviadas % 2 ? primeira : segunda);
      }
      expect(await contar()).toBe(20);

      const nova = await criarImovel(pancho, 'Trindade');
      for (const resposta of [
        await mandar(rita, primeira),
        await iniciar(rita, nova),
      ]) {
        expect(recusa(resposta)?.codigo).toBe('MUITAS_MENSAGENS');
      }
      expect(await contar()).toBe(20);
      expect((await mandar(pancho, primeira)).errors).toBeUndefined();

      await banco.query(
        "UPDATE mensagem SET criada_em = criada_em - interval '61 seconds'",
      );
      expect((await mandar(rita, primeira)).errors).toBeUndefined();
    });
  });

  describe('envios simultâneos', () => {
    it('os dois escrevendo ao mesmo tempo recebem números em ordem, sem falha', async () => {
      const id = await criarConversa();
      const respostas = await Promise.all(
        de(1, 16).map((vez) => mandar(vez % 2 ? rita : pancho, id, `${vez}`)),
      );

      expect(respostas.every(({ data }) => data?.enviarMensagem)).toBe(true);
      expect(numeros(await ler(rita, id))).toEqual(de(1, 17));
    });

    it('RN28: o limite vale também para 25 envios juntos', async () => {
      const id = await criarConversa();
      const respostas = await Promise.all(
        de(1, 25).map(() => mandar(rita, id)),
      );
      const recusadas = respostas.filter(
        (resposta) => recusa(resposta)?.codigo === 'MUITAS_MENSAGENS',
      );

      expect(recusadas).toHaveLength(6);
      expect(await contar()).toBe(20);
    });

    it('duas contas começando uma no imóvel da outra não travam entre si', async () => {
      const [doPancho, daRita] = [
        await Promise.all(de(1, 8).map((n) => criarImovel(pancho, `P${n}`))),
        await Promise.all(de(1, 8).map((n) => criarImovel(rita, `R${n}`))),
      ];
      const respostas = await Promise.all([
        ...doPancho.map((imovel) => iniciar(rita, imovel)),
        ...daRita.map((imovel) => iniciar(pancho, imovel)),
      ]);

      expect(respostas.filter(({ errors }) => errors)).toEqual([]);
      expect(await banco.getRepository(Conversa).count()).toBe(1);
      expect(await contar()).toBe(16);
    });
  });
});
