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

const CANDIDATOS = `{
  candidatos {
    nome telefone email mensagem criadoEm lido
    imovel { id tipo bairro valorAluguel ativo fotos { id } }
  }
}`;
const QUANTIDADES = '{ candidatosPorImovel { imovelId total novos } }';

type Candidato = Interesse & { lido: boolean };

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
    (
      await enviar<{ candidatos: Candidato[] }>(
        app,
        CANDIDATOS,
        {},
        dono.cookie,
      )
    ).data!.candidatos;
  const quantidades = async (dono: Dono) =>
    (
      await enviar<{ candidatosPorImovel: QuantidadeDeCandidatos[] }>(
        app,
        QUANTIDADES,
        {},
        dono.cookie,
      )
    ).data!.candidatosPorImovel;

  it('CA01: sem login, a API recusa as duas consultas', async () => {
    await pedir(await criarImovel(pancho), '2026-12-25T17:20:00Z');

    for (const consulta of [CANDIDATOS, QUANTIDADES]) {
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
      lido: true,
    };
    expect(await candidatos(pancho)).toEqual([
      { ...daRita, criadoEm: '2026-12-25T17:20:00.000Z', imovel: daCasa },
      {
        nome: 'José Reis',
        telefone: '4833330000',
        email: 'jose@example.com',
        mensagem: 'Aceita gato?',
        criadoEm: '2026-12-24T12:05:00.000Z',
        lido: false,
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
});
