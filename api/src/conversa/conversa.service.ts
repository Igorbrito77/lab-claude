import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Raw,
  Repository,
  type EntityManager,
  type FindOptionsWhere,
  type SelectQueryBuilder,
} from 'typeorm';
import { paginar } from '../comum/pagina.js';
import { DadosInvalidos } from '../comum/validacao.js';
import { FotoService } from '../foto/foto.service.js';
import { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { Interesse } from '../interesse/interesse.entity.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { Conversa } from './conversa.entity.js';
import {
  CandidatoNaoEncontrado,
  CandidatoSemConta,
  ConversaNaoEncontrada,
  ConversaNoProprioImovel,
  MuitasMensagens,
} from './conversa.erros.js';
import type {
  ConversaDoParticipante,
  InicioDeConversa,
  PaginaDeConversas,
} from './conversa.model.js';
import type { TrechoDaConversaArgs } from './dto/trecho-da-conversa.args.js';
import { Mensagem } from './mensagem.entity.js';

const CONVERSAS_POR_PAGINA = 10;
const MENSAGENS_POR_CONSULTA = 30;
const MENSAGENS_POR_MINUTO = 20;
const TAMANHO_DO_TRECHO = 120;

/** As duas em consulta com o alias `conversa` e o parâmetro `contaId`. */
const DA_CONTA =
  '(conversa.primeiraId = :contaId OR conversa.segundaId = :contaId)';
/** Até que número a conta leu. */
const LIDA_ATE = `CASE WHEN conversa.primeiraId = :contaId
  THEN conversa.lidaPelaPrimeira ELSE conversa.lidaPelaSegunda END`;

/**
 * Toda consulta e gravação leva a conta logada: só os participantes alcançam a conversa, e para os outros
 * ela não existe (RN26 da spec 009).
 */
@Injectable()
export class ConversaService {
  constructor(
    @InjectRepository(Conversa)
    private readonly conversas: Repository<Conversa>,
    @InjectRepository(Mensagem)
    private readonly mensagens: Repository<Mensagem>,
    private readonly fotoService: FotoService,
  ) {}

  /** O imóvel só diz quem é a pessoa: inativo, ainda leva à conversa que já existe com ela. */
  async buscarComProprietario(
    contaId: string,
    imovelId: string,
  ): Promise<InicioDeConversa> {
    const imovel = await this.conversas.manager.findOne(Imovel, {
      select: { id: true, proprietarioId: true, ativo: true },
      where: { id: imovelId },
    });
    if (!imovel) throw new ImovelIndisponivel();
    const inicio = await this.buscarInicio(contaId, imovel.proprietarioId);
    if (!imovel.ativo && !inicio.conversaId) throw new ImovelIndisponivel();
    if (imovel.proprietarioId === contaId) throw new ConversaNoProprioImovel();
    return inicio;
  }

  async buscarComCandidato(
    contaId: string,
    candidatoId: string,
  ): Promise<InicioDeConversa> {
    const { manager } = this.conversas;
    return this.buscarInicio(
      contaId,
      await this.contaDoCandidato(manager, contaId, candidatoId),
    );
  }

  iniciarComProprietario(
    contaId: string,
    imovelId: string,
    texto: string,
  ): Promise<string> {
    return this.iniciar(contaId, texto, async (manager) => {
      // A trava impede que o imóvel seja inativado entre a conferência e a gravação.
      const imovel = await manager.findOne(Imovel, {
        select: { id: true, proprietarioId: true },
        where: { id: imovelId, ativo: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!imovel) throw new ImovelIndisponivel();
      if (imovel.proprietarioId === contaId) {
        throw new ConversaNoProprioImovel();
      }
      return imovel.proprietarioId;
    });
  }

  iniciarComCandidato(
    contaId: string,
    candidatoId: string,
    texto: string,
  ): Promise<string> {
    return this.iniciar(contaId, texto, (manager) =>
      this.contaDoCandidato(manager, contaId, candidatoId),
    );
  }

  /**
   * Devolve o id da conversa. Se as duas contas já tiverem uma, a mensagem entra nela: quem decide é a
   * restrição única do banco, o que vale também para dois começos simultâneos, um de cada lado.
   */
  private iniciar(
    contaId: string,
    texto: string,
    acharOutro: (manager: EntityManager) => Promise<string>,
  ): Promise<string> {
    return this.conversas.manager.transaction(async (manager) => {
      await this.reservarEnvio(manager, contaId);
      const par = ordenarPar(contaId, await acharOutro(manager));
      await manager
        .createQueryBuilder()
        .insert()
        .into(Conversa)
        .values(par)
        .orIgnore()
        // Senão o TypeORM acrescenta ao par as colunas gravadas, e a busca abaixo não acharia a conversa.
        .updateEntity(false)
        .execute();
      return this.gravar(manager, contaId, texto, par);
    });
  }

  /** Só de quem pediu um imóvel desta conta, e só se enviou o pedido com login. */
  private async contaDoCandidato(
    manager: EntityManager,
    contaId: string,
    candidatoId: string,
  ): Promise<string> {
    const candidato = await manager.findOne(Interesse, {
      select: { id: true, contaId: true },
      where: { id: candidatoId, imovel: { proprietarioId: contaId } },
    });
    if (!candidato) throw new CandidatoNaoEncontrado();
    if (!candidato.contaId) throw new CandidatoSemConta();
    return candidato.contaId;
  }

  private async buscarInicio(
    contaId: string,
    outroId: string,
  ): Promise<InicioDeConversa> {
    const [conversa, { nome }, foto] = await Promise.all([
      this.conversas.findOne({
        select: { id: true },
        where: ordenarPar(contaId, outroId),
      }),
      this.conversas.manager.findOneOrFail(Proprietario, {
        select: { id: true, nome: true },
        where: { id: outroId },
      }),
      this.fotoService.buscarDePerfil(outroId),
    ]);
    return { conversaId: conversa?.id ?? null, outro: { nome, foto } };
  }

  async enviar(contaId: string, id: string, texto: string): Promise<void> {
    await this.conversas.manager.transaction(async (manager) => {
      await this.reservarEnvio(manager, contaId);
      await this.gravar(manager, contaId, texto, participando(contaId, id));
    });
  }

  /**
   * Recusa quem passou do limite. A trava na conta põe em fila os envios dela, senão vários ao mesmo tempo
   * veriam a mesma contagem e passariam juntos. Vem antes da trava da conversa em todo envio: em outra
   * ordem, dois poderiam esperar um pelo outro. Pelo mesmo motivo não é `pessimistic_write`, que impediria
   * outra pessoa de gravar uma conversa com esta conta.
   */
  private async reservarEnvio(
    manager: EntityManager,
    contaId: string,
  ): Promise<void> {
    await manager.findOne(Proprietario, {
      select: { id: true },
      where: { id: contaId },
      lock: { mode: 'for_no_key_update' },
    });
    const recentes = await manager.countBy(Mensagem, {
      autorId: contaId,
      criadaEm: Raw((coluna) => `${coluna} > now() - interval '1 minute'`),
    });
    if (recentes >= MENSAGENS_POR_MINUTO) throw new MuitasMensagens();
  }

  /** A trava na conversa faz os números saírem em ordem, sem repetir nem pular. */
  private async gravar(
    manager: EntityManager,
    autorId: string,
    texto: string,
    qual: FindOptionsWhere<Conversa> | FindOptionsWhere<Conversa>[],
  ): Promise<string> {
    const conversa = await manager.findOne(Conversa, {
      select: { id: true, ultimoNumero: true },
      where: qual,
      lock: { mode: 'for_no_key_update' },
    });
    if (!conversa) throw new ConversaNaoEncontrada();

    const { id: conversaId, ultimoNumero } = conversa;
    const numero = ultimoNumero + 1;
    await manager.insert(Mensagem, { conversaId, numero, autorId, texto });
    await manager.update(
      Conversa,
      { id: conversaId },
      { ultimoNumero: numero, ultimaMensagemEm: () => 'now()' },
    );
    return conversaId;
  }

  /** Da que tem a mensagem mais nova à mais antiga. */
  async listar(contaId: string, pedida: number): Promise<PaginaDeConversas> {
    const pagina = await paginar(
      pedida,
      CONVERSAS_POR_PAGINA,
      () => this.daConta(contaId).getCount(),
      async ({ skip, take }) => {
        // Corta antes de juntar contas e mensagem, para não juntar os de todas as conversas.
        const daPagina = await maisNovas(this.daConta(contaId))
          .select('conversa.id')
          .offset(skip)
          .limit(take)
          .getMany();
        return maisNovas(this.detalhar(this.daConta(contaId)))
          .andWhere('conversa.id IN (:...ids)', {
            ids: daPagina.map(({ id }) => id),
          })
          .getMany();
      },
    );
    return { ...pagina, itens: await this.montar(contaId, pagina.itens) };
  }

  async buscar(contaId: string, id: string): Promise<ConversaDoParticipante> {
    const conversa = await this.detalhar(this.daConta(contaId))
      .andWhere('conversa.id = :id', { id })
      .getOne();
    if (!conversa) throw new ConversaNaoEncontrada();
    const [montada] = await this.montar(contaId, [conversa]);
    return montada;
  }

  /** Da mais antiga à mais nova. Sem trecho, as últimas. */
  async listarMensagens(
    contaId: string,
    conversaId: string,
    { antesDe, depoisDe }: TrechoDaConversaArgs,
  ): Promise<Mensagem[]> {
    if (antesDe != null && depoisDe != null) {
      throw new DadosInvalidos([
        {
          campo: 'depoisDe',
          mensagem: 'Informe só um dos dois: antesDe ou depoisDe',
        },
      ]);
    }
    const paraFrente = depoisDe != null;
    const consulta = this.mensagens
      .createQueryBuilder('mensagem')
      .innerJoin('mensagem.conversa', 'conversa')
      .where(DA_CONTA, { contaId })
      .andWhere('mensagem.conversaId = :conversaId', { conversaId })
      .orderBy('mensagem.numero', paraFrente ? 'ASC' : 'DESC')
      .limit(MENSAGENS_POR_CONSULTA);
    if (paraFrente)
      consulta.andWhere('mensagem.numero > :depoisDe', { depoisDe });
    if (antesDe != null)
      consulta.andWhere('mensagem.numero < :antesDe', { antesDe });
    const mensagens = await consulta.getMany();
    // Sem nenhuma, ou não há mensagens nesse trecho, ou a conversa não é da conta.
    if (
      !mensagens.length &&
      !(await this.conversas.existsBy(participando(contaId, conversaId)))
    ) {
      throw new ConversaNaoEncontrada();
    }
    for (const mensagem of mensagens) {
      mensagem.minha = mensagem.autorId === contaId;
    }
    return paraFrente ? mensagens : mensagens.reverse();
  }

  /** De todas as conversas da conta. */
  contarNaoLidas(contaId: string): Promise<number> {
    return this.naoLidas(contaId).getCount();
  }

  /**
   * Marca tudo até o número informado, inclusive o que a tela não carregou, e devolve quantas continuam não
   * lidas em todas as conversas. O número gravado nunca diminui nem passa da última mensagem, então a que
   * chegar depois continua não lida.
   */
  async marcarComoLida(
    contaId: string,
    id: string,
    ate: number,
  ): Promise<number> {
    const conversa = await this.conversas.findOne({
      select: { id: true, primeiraId: true },
      where: participando(contaId, id),
    });
    if (!conversa) throw new ConversaNaoEncontrada();

    const ateAqui = (coluna: string) => () =>
      `GREATEST(${coluna}, LEAST(:ate, ultimo_numero))`;
    const gravacao = this.conversas.createQueryBuilder().update();
    await (
      conversa.primeiraId === contaId
        ? gravacao
            .set({ lidaPelaPrimeira: ateAqui('lida_pela_primeira') })
            .where({ id, primeiraId: contaId })
        : gravacao
            .set({ lidaPelaSegunda: ateAqui('lida_pela_segunda') })
            .where({ id, segundaId: contaId })
    )
      .setParameter('ate', ate)
      .execute();
    return this.contarNaoLidas(contaId);
  }

  /** As que o outro enviou depois da última que a conta leu. */
  private naoLidas(contaId: string): SelectQueryBuilder<Mensagem> {
    return (
      this.mensagens
        .createQueryBuilder('mensagem')
        .innerJoin('mensagem.conversa', 'conversa')
        .where(DA_CONTA, { contaId })
        // Dispensa procurar mensagens nas conversas já lidas, que são quase todas.
        .andWhere(`conversa.ultimoNumero > ${LIDA_ATE}`)
        .andWhere(`mensagem.numero > ${LIDA_ATE}`)
        .andWhere('mensagem.autorId <> :contaId')
    );
  }

  private daConta(contaId: string): SelectQueryBuilder<Conversa> {
    return this.conversas
      .createQueryBuilder('conversa')
      .where(DA_CONTA, { contaId });
  }

  /** Só relações de um para um: cada conversa continua sendo uma linha. */
  private detalhar(
    consulta: SelectQueryBuilder<Conversa>,
  ): SelectQueryBuilder<Conversa> {
    return consulta
      .innerJoin('conversa.primeira', 'primeira')
      .innerJoin('conversa.segunda', 'segunda')
      .innerJoinAndMapOne(
        'conversa.ultima',
        Mensagem,
        'ultima',
        'ultima.conversaId = conversa.id AND ultima.numero = conversa.ultimoNumero',
      )
      .addSelect([
        'primeira.id',
        'primeira.nome',
        'segunda.id',
        'segunda.nome',
      ]);
  }

  /** Junta o que não vem na consulta de `detalhar`, de todas as conversas de uma vez. */
  private async montar(
    contaId: string,
    conversas: Conversa[],
  ): Promise<ConversaDoParticipante[]> {
    if (!conversas.length) return [];
    const vistas = conversas.map((conversa) => ({
      conversa,
      outro:
        conversa.primeiraId === contaId
          ? conversa.segunda!
          : conversa.primeira!,
    }));
    const retratos = await this.fotoService.buscarRetratos(
      vistas.map(({ outro }) => outro.id),
    );
    const naoLidas = await this.naoLidas(contaId)
      .select('mensagem.conversaId', 'id')
      // O count do Postgres é bigint, que chegaria como texto.
      .addSelect('count(*)::int', 'quantas')
      .andWhere('conversa.id IN (:...ids)', {
        ids: conversas.map(({ id }) => id),
      })
      .groupBy('mensagem.conversaId')
      .getRawMany<{ id: string; quantas: number }>();
    const porConversa = new Map(
      naoLidas.map(({ id, quantas }) => [id, quantas]),
    );
    return vistas.map(({ conversa: { id, ultima }, outro }) => ({
      id,
      outro: { nome: outro.nome, foto: retratos.get(outro.id) ?? null },
      ultimaMensagem: {
        // Por caractere, e não por unidade do JavaScript, para não cortar um emoji ao meio.
        trecho: [...ultima!.texto].slice(0, TAMANHO_DO_TRECHO).join(''),
        criadaEm: ultima!.criadaEm,
        minha: ultima!.autorId === contaId,
      },
      naoLidas: porConversa.get(id) ?? 0,
    }));
  }
}

function maisNovas(
  consulta: SelectQueryBuilder<Conversa>,
): SelectQueryBuilder<Conversa> {
  return consulta
    .orderBy('conversa.ultimaMensagemEm', 'DESC')
    .addOrderBy('conversa.id', 'DESC');
}

/** As duas contas como a conversa as guarda. O banco ordena uuid como o JavaScript ordena o texto dele. */
function ordenarPar(
  uma: string,
  outra: string,
): Pick<Conversa, 'primeiraId' | 'segundaId'> {
  const [primeiraId, segundaId] = uma < outra ? [uma, outra] : [outra, uma];
  return { primeiraId, segundaId };
}

/** A conversa, se a conta for um dos dois participantes. */
function participando(
  contaId: string,
  id: string,
): FindOptionsWhere<Conversa>[] {
  return [
    { id, primeiraId: contaId },
    { id, segundaId: contaId },
  ];
}
