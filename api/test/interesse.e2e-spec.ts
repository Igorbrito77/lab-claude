import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Foto } from '../src/foto/foto.entity.js';
import { Imovel } from '../src/imovel/imovel.entity.js';
import { TipoImovel } from '../src/imovel/tipo-imovel.enum.js';
import { Interesse } from '../src/interesse/interesse.entity.js';
import type { QuantidadeDeCandidatos } from '../src/interesse/quantidade-de-candidatos.model.js';
import {
  criarDono,
  enviar,
  enviarFoto,
  limparBanco,
  recusa,
  subirApp,
  type Dono,
} from './apoio.js';

const CANDIDATOS = `query (
  $filtros: FiltrosCandidatosInput, $pagina: Int, $visita: DateTime
) {
  candidatos(filtros: $filtros, pagina: $pagina, visita: $visita) {
    itens {
      nome telefone email mensagem criadoEm novo
      imovel { id tipo bairro valorAluguel ativo fotos { id } }
    }
    total pagina paginas visita
  }
}`;
const MARCAVEIS = `query (
  $filtros: FiltrosCandidatosInput, $pagina: Int, $visita: DateTime, $pedido: ID
) {
  candidatos(filtros: $filtros, pagina: $pagina, visita: $visita, pedido: $pedido) {
    itens { id nome novo } total pagina paginas visita
  }
}`;
const IMOVEIS = `{ imoveisComCandidatos {
  id tipo logradouro numero complemento bairro cidade uf ativo
} }`;
const QUANTIDADES = '{ candidatosPorImovel { imovelId total novos } }';

interface Pagina {
  itens: Interesse[];
  total: number;
  pagina: number;
  paginas: number;
  visita: string;
}

describe('Candidatos (e2e)', () => {
  let app: INestApplication<App>;
  let banco: DataSource;
  let pancho: Dono;
  let beto: Dono;

  beforeAll(async () => {
    app = await subirApp();
    banco = app.get(DataSource);
    await limparBanco(app);
    pancho = await criarDono(app, 'Pancho');
    beto = await criarDono(app, 'Beto');
  });

  beforeEach(() => banco.query('TRUNCATE imovel CASCADE'));

  afterAll(() => app?.close());

  /** Direto no banco: aqui o cadastro em si não está em teste. */
  async function criarImovel(
    dono: Dono,
    dados: Partial<Imovel> = {},
  ): Promise<string> {
    const bairro = dados.bairro ?? 'Campeche';
    const { id } = await banco.getRepository(Imovel).save({
      proprietarioId: dono.id,
      tipo: TipoImovel.CASA,
      cep: '88000000',
      logradouro: 'Rua A',
      numero: '1',
      cidade: 'Florianópolis',
      uf: 'SC',
      valorAluguel: '3200.00',
      enderecoChave: `${dono.nome} ${bairro}`,
      ...dados,
      bairro,
    });
    return id;
  }

  /** Também direto no banco, para escolher a data e se já foi visto. */
  const pedir = (
    imovelId: string,
    criadoEm: string,
    dados: Partial<Interesse> = {},
  ) =>
    banco.getRepository(Interesse).insert({
      imovelId,
      nome: 'Rita Lima',
      telefone: '31999990000',
      email: 'rita@example.com',
      criadoEm: new Date(criadoEm),
      lidoEm: new Date(criadoEm),
      ...dados,
    });

  const candidatos = async (dono: Dono) =>
    (await enviar<{ candidatos: Pagina }>(app, CANDIDATOS, {}, dono.cookie))
      .data!.candidatos.itens;
  const quantidades = async (dono: Dono) =>
    (
      await enviar<{ candidatosPorImovel: QuantidadeDeCandidatos[] }>(
        app,
        QUANTIDADES,
        {},
        dono.cookie,
      )
    ).data!.candidatosPorImovel;

  it('CA01: sem login, a API recusa as três consultas', async () => {
    await pedir(await criarImovel(pancho), '2026-12-25T17:20:00Z');

    for (const consulta of [CANDIDATOS, QUANTIDADES, IMOVEIS]) {
      const resposta = await enviar(app, consulta);
      expect(recusa(resposta)?.codigo).toBe('NAO_AUTENTICADO');
      expect(resposta.data).toBeNull();
    }
  });

  it('CA01: outro proprietário não recebe nada do Pancho', async () => {
    await pedir(await criarImovel(pancho), '2026-12-25T17:20:00Z');

    expect(await candidatos(beto)).toEqual([]);
    expect(await quantidades(beto)).toEqual([]);
  });

  it('CA02: traz os de todos os imóveis, do mais recente ao mais antigo, inclusive de inativo', async () => {
    const fotos = [
      await enviarFoto(app, pancho.cookie),
      await enviarFoto(app, pancho.cookie),
    ];
    const casa = await criarImovel(pancho);
    const apartamento = await criarImovel(pancho, {
      tipo: TipoImovel.APARTAMENTO,
      bairro: 'Bela Vista',
      valorAluguel: '1850.50',
      ativo: false,
    });
    await banco
      .getRepository(Foto)
      .update(fotos[1], { imovelId: casa, ordem: 0 });
    await banco
      .getRepository(Foto)
      .update(fotos[0], { imovelId: casa, ordem: 1 });
    // Fora de ordem, para a posição não vir da gravação nem do imóvel.
    await pedir(casa, '2026-12-24T12:05:00Z', {
      nome: 'José Reis',
      telefone: '4833330000',
      email: 'jose@example.com',
      mensagem: 'Aceita gato?',
      lidoEm: null,
    });
    await pedir(apartamento, '2026-12-20T13:00:00Z');
    await pedir(casa, '2026-12-25T17:20:00Z');
    await pedir(await criarImovel(beto), '2026-12-25T18:00:00Z', {
      nome: 'Davi',
    });

    const daCasa = {
      id: casa,
      tipo: 'CASA',
      bairro: 'Campeche',
      valorAluguel: '3200.00',
      ativo: true,
      fotos: [{ id: fotos[1] }, { id: fotos[0] }],
    };
    const daRita = {
      nome: 'Rita Lima',
      telefone: '31999990000',
      email: 'rita@example.com',
      mensagem: null,
      novo: false,
    };
    expect(await candidatos(pancho)).toEqual([
      { ...daRita, criadoEm: '2026-12-25T17:20:00.000Z', imovel: daCasa },
      {
        nome: 'José Reis',
        telefone: '4833330000',
        email: 'jose@example.com',
        mensagem: 'Aceita gato?',
        criadoEm: '2026-12-24T12:05:00.000Z',
        novo: true,
        imovel: daCasa,
      },
      {
        ...daRita,
        criadoEm: '2026-12-20T13:00:00.000Z',
        imovel: {
          id: apartamento,
          tipo: 'APARTAMENTO',
          bairro: 'Bela Vista',
          valorAluguel: '1850.50',
          ativo: false,
          fotos: [],
        },
      },
    ]);
  });

  it('CA12: conta o total e os novos de cada imóvel, sem os que não têm candidato', async () => {
    const casa = await criarImovel(pancho);
    const inativo = await criarImovel(pancho, {
      bairro: 'Bela Vista',
      ativo: false,
    });
    await criarImovel(pancho, { bairro: 'Centro' });
    await pedir(casa, '2026-12-25T17:20:00Z', { lidoEm: null });
    await pedir(casa, '2026-12-24T12:05:00Z', { email: 'jose@example.com' });
    await pedir(inativo, '2026-12-20T13:00:00Z');
    await pedir(await criarImovel(beto), '2026-12-25T18:00:00Z');

    const contagem = await quantidades(pancho);
    expect(contagem).toHaveLength(2);
    expect(contagem).toEqual(
      expect.arrayContaining([
        { imovelId: casa, total: 2, novos: 1 },
        { imovelId: inativo, total: 1, novos: 0 },
      ]),
    );
  });

  describe('páginas e filtros (spec 008)', () => {
    async function consultar(
      variaveis: object = {},
      dono = pancho,
    ): Promise<Pagina> {
      const { data, errors } = await enviar<{ candidatos: Pagina }>(
        app,
        MARCAVEIS,
        variaveis,
        dono.cookie,
      );
      expect(errors).toBeUndefined();
      return data!.candidatos;
    }

    const marcar = ({ itens }: Pagina) =>
      enviar(
        app,
        'mutation ($ids: [ID!]!) { marcarNotificacoesComoLidas(ids: $ids) }',
        { ids: itens.map(({ id }) => id) },
        pancho.cookie,
      );

    /** `P1` é o mais antigo. O e-mail tem outro nome, para a busca por nome não achar os dois. */
    async function pedirVarios(
      imovelId: string,
      quantidade: number,
      dados: Partial<Interesse> = {},
      primeiro = 1,
    ): Promise<void> {
      for (let numero = primeiro; numero < primeiro + quantidade; numero++) {
        const minuto = String(numero).padStart(2, '0');
        await pedir(imovelId, `2026-12-20T10:${minuto}:00Z`, {
          nome: `P${numero}`,
          email: `pessoa.${numero}@example.com`,
          ...dados,
        });
      }
    }

    const nomes = ({ itens }: Pagina) => itens.map(({ nome }) => nome);
    /** Do P de número maior ao menor. */
    const de = (maior: number, menor: number) =>
      Array.from({ length: maior - menor + 1 }, (_, i) => `P${maior - i}`);

    it('CA08: 10 por página, com o total de todos, e a busca acha o que está na última', async () => {
      const casa = await criarImovel(pancho);
      const outro = await criarImovel(pancho, { bairro: 'Centro' });
      await pedir(casa, '2026-12-01T10:00:00Z', { nome: 'Rita' });
      await pedirVarios(casa, 14);
      await pedirVarios(outro, 10, {}, 15);

      const paginas = [
        await consultar(),
        await consultar({ pagina: 2 }),
        await consultar({ pagina: 3 }),
      ];
      expect(paginas.map(nomes)).toEqual([
        de(24, 15),
        de(14, 5),
        [...de(4, 1), 'Rita'],
      ]);
      expect(paginas[0]).toMatchObject({ total: 25, pagina: 1, paginas: 3 });
      expect(await consultar({ pagina: 9 })).toMatchObject({ pagina: 3 });

      const achados = await consultar({ filtros: { busca: 'rita' } });
      expect(achados).toMatchObject({ total: 1, paginas: 1 });
      expect(nomes(achados)).toEqual(['Rita']);
      expect(await consultar({ filtros: { imovelId: outro } })).toMatchObject({
        total: 10,
        paginas: 1,
      });
    });

    it('todos na mesma hora continuam sem repetir nem pular nenhum', async () => {
      const casa = await criarImovel(pancho);
      const criadoEm = new Date('2026-12-20T10:00:00Z');
      await pedirVarios(casa, 25, { criadoEm });
      const paginas = [
        await consultar(),
        await consultar({ pagina: 2 }),
        await consultar({ pagina: 3 }),
      ];

      expect(new Set(paginas.flatMap(nomes)).size).toBe(25);
    });

    it.each([
      ['CA09: sem acento', 'JOSE', ['José Reis']],
      ['CA09: com acento', 'JOSÉ', ['José Reis']],
      ['CA09: o sublinhado é texto', 'ana_', ['Ana']],
      ['CA09: o percentual é texto', '%', []],
      ['CA09: a barra é texto', '\\', []],
      ['parte do e-mail', 'JOSE.REIS@', ['José Reis']],
      ['espaços sobrando', '  jose   reis ', ['José Reis']],
      ['só espaços é sem busca', '   ', ['José Reis', 'Ana', 'Outra']],
      ['mensagem não conta', 'gato', []],
    ])('%s', async (_caso, busca, esperados) => {
      const casa = await criarImovel(pancho);
      await pedir(casa, '2026-12-20T10:01:00Z', {
        nome: 'Outra',
        email: 'analima@example.com',
        mensagem: 'gato',
      });
      await pedir(casa, '2026-12-20T10:02:00Z', {
        nome: 'Ana',
        email: 'ana_lima@example.com',
      });
      await pedir(casa, '2026-12-20T10:03:00Z', {
        nome: 'José Reis',
        email: 'jose.reis@example.com',
      });

      expect(nomes(await consultar({ filtros: { busca } }))).toEqual(esperados);
    });

    it.each([
      ['colado com espaço que não quebra', 'Ana\u00a0Lima', 'ana lima'],
      ['procurado com esse espaço', 'Ana Lima', 'ana\u00a0lima'],
      ['em japonês', 'ガンジー', 'ガンジー'],
      ['em hindi', 'प्रिया', 'प्रिया'],
      ['em grego', 'ΟΔΟΣ', 'ΟΔΟΣ'],
    ])('RN11: acha o nome %s', async (_caso, nome, busca) => {
      const casa = await criarImovel(pancho);
      await pedir(casa, '2026-12-20T10:01:00Z', { nome });
      await pedir(casa, '2026-12-20T10:02:00Z', {
        nome: 'Outra',
        email: 'outra@example.com',
      });

      expect(nomes(await consultar({ filtros: { busca } }))).toEqual([nome]);
    });

    it('RN10: com os três filtros, só vem quem atende a todos', async () => {
      const casa = await criarImovel(pancho);
      const outro = await criarImovel(pancho, { bairro: 'Centro' });
      const novo = { lidoEm: null };
      await pedir(casa, '2026-12-20T10:01:00Z', {
        nome: 'Rita Certa',
        ...novo,
      });
      await pedir(casa, '2026-12-20T10:02:00Z', {
        nome: 'Rita já vista',
        email: 'vista@example.com',
      });
      await pedir(casa, '2026-12-20T10:03:00Z', {
        nome: 'José',
        email: 'jose@example.com',
        ...novo,
      });
      await pedir(outro, '2026-12-20T10:04:00Z', {
        nome: 'Rita do outro',
        ...novo,
      });

      const filtros = { imovelId: casa, soNovos: true, busca: 'rita' };
      const resposta = await consultar({ filtros });
      expect(nomes(resposta)).toEqual(['Rita Certa']);
      expect(resposta).toMatchObject({ total: 1, paginas: 1 });
    });

    it('CA11: "Só novos" não pula ninguém, mesmo com a página 1 já marcada', async () => {
      const casa = await criarImovel(pancho);
      await pedirVarios(casa, 8);
      await pedirVarios(casa, 12, { lidoEm: null }, 9);
      const aberta = await consultar();
      const { visita } = aberta;
      await marcar(aberta);

      const filtros = { soNovos: true };
      const primeira = await consultar({ filtros, visita });
      const segunda = await consultar({ filtros, visita, pagina: 2 });
      await marcar(segunda);
      expect(primeira).toMatchObject({ total: 12, paginas: 2, visita });
      expect(nomes(primeira)).toEqual(de(20, 11));
      expect(nomes(segunda)).toEqual(de(10, 9));
      expect(await consultar({ filtros, visita })).toEqual(primeira);
      expect(primeira.itens.every(({ novo }) => novo)).toBe(true);

      // Na visita seguinte, nenhum é novo.
      expect(await consultar({ filtros })).toMatchObject({ total: 0 });
      expect((await consultar()).itens.some(({ novo }) => novo)).toBe(false);
    });

    it('CA12: quem chega durante a visita só aparece na próxima', async () => {
      const casa = await criarImovel(pancho);
      await pedirVarios(casa, 25);
      const { visita } = await consultar();
      await banco.getRepository(Interesse).insert({
        imovelId: casa,
        nome: 'Davi',
        telefone: '31999990000',
        email: 'davi@example.com',
      });

      const segunda = await consultar({ visita, pagina: 2 });
      expect(segunda.total).toBe(25);
      expect(nomes(segunda)).toEqual(de(15, 6));
      expect(nomes(await consultar())[0]).toBe('Davi');
    });

    describe('CA13: o pedido de uma notificação', () => {
      const idDe = async (nome: string) =>
        (await banco.getRepository(Interesse).findOneByOrFail({ nome })).id;

      it.each([
        ['P15', 1],
        ['P6', 1],
        ['P5', 2],
        ['P3', 2],
        ['P1', 2],
      ])(
        '%s, entre 15 do imóvel, está na página %i',
        async (nome, esperada) => {
          const casa = await criarImovel(pancho);
          const outro = await criarImovel(pancho, { bairro: 'Centro' });
          await pedirVarios(casa, 15);
          // Mais recentes, mas de outro imóvel: não entram na conta.
          await pedirVarios(outro, 12, {}, 30);

          const resposta = await consultar({
            filtros: { imovelId: casa },
            pedido: await idDe(nome),
          });
          expect(resposta).toMatchObject({ total: 15, pagina: esperada });
          expect(nomes(resposta)).toContain(nome);
        },
      );

      it('todos na mesma hora: o desempate também vale para achar a página', async () => {
        const casa = await criarImovel(pancho);
        const criadoEm = new Date('2026-12-20T10:00:00Z');
        await pedirVarios(casa, 25, { criadoEm });

        for (const nome of ['P1', 'P9', 'P17', 'P25']) {
          const resposta = await consultar({ pedido: await idDe(nome) });
          expect(nomes(resposta)).toContain(nome);
        }
      });

      it('de outro dono, inexistente ou malformado, a resposta é a página 1', async () => {
        const casa = await criarImovel(pancho);
        await pedirVarios(casa, 25);
        await pedir(await criarImovel(beto), '2026-12-01T10:00:00Z', {
          nome: 'Do Beto',
        });
        const { visita, ...primeira } = await consultar();

        for (const pedido of [
          await idDe('Do Beto'),
          '00000000-0000-4000-8000-000000000000',
          'nenhum',
        ]) {
          expect(await consultar({ pedido, visita })).toMatchObject(primeira);
        }
      });
    });

    it('CA17: os filtros não alcançam o que é de outro dono', async () => {
      const casa = await criarImovel(pancho);
      await pedirVarios(casa, 3, { lidoEm: null });
      // Casa com o e-mail dos três: sem resultado para o Beto, é porque a conferência de dono valeu.
      const porEmail = { busca: 'pessoa' };
      expect(await consultar({ filtros: porEmail })).toMatchObject({
        total: 3,
      });

      for (const filtros of [
        {},
        { imovelId: casa },
        { busca: 'P1' },
        porEmail,
        { soNovos: true },
        { imovelId: casa, soNovos: true, ...porEmail },
      ]) {
        expect(await consultar({ filtros }, beto)).toMatchObject({
          itens: [],
          total: 0,
          paginas: 1,
        });
      }
    });

    it.each([
      ['pagina', { pagina: 0 }],
      ['busca', { filtros: { busca: 'a'.repeat(255) } }],
      ['imovelId', { filtros: { imovelId: 'nenhum' } }],
      ['pedido', { pedido: 'a'.repeat(37) }],
    ])('CA16: recusa %s inválido', async (campo, variaveis) => {
      const resposta = await enviar(app, MARCAVEIS, variaveis, pancho.cookie);
      expect(recusa(resposta)).toMatchObject({
        codigo: 'DADOS_INVALIDOS',
        campos: [{ campo }],
      });
    });

    it('RN10: as opções trazem cada imóvel do dono com candidato uma vez, inclusive o inativo', async () => {
      const casa = await criarImovel(pancho);
      const inativo = await criarImovel(pancho, {
        bairro: 'Centro',
        complemento: 'Fundos',
        ativo: false,
      });
      await criarImovel(pancho, { bairro: 'Lapa' });
      await pedirVarios(casa, 2);
      await pedirVarios(inativo, 1);
      await pedirVarios(await criarImovel(beto), 1);

      const opcoes = async (dono: Dono) =>
        (
          await enviar<{ imoveisComCandidatos: Imovel[] }>(
            app,
            IMOVEIS,
            {},
            dono.cookie,
          )
        ).data!.imoveisComCandidatos;
      const emComum = {
        tipo: 'CASA',
        logradouro: 'Rua A',
        numero: '1',
        cidade: 'Florianópolis',
        uf: 'SC',
      };
      expect(await opcoes(pancho)).toEqual([
        {
          ...emComum,
          id: inativo,
          bairro: 'Centro',
          complemento: 'Fundos',
          ativo: false,
        },
        {
          ...emComum,
          id: casa,
          bairro: 'Campeche',
          complemento: null,
          ativo: true,
        },
      ]);
      expect(await opcoes(beto)).toHaveLength(1);
    });
  });
});
