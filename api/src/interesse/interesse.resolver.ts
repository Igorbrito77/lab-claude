import { ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { lerToken } from '../sessao/cookie.js';
import type { ContextoGraphql } from '../sessao/requisicao.js';
import { ProprietarioLogado, Publico } from '../sessao/sessao.guard.js';
import { SessaoService } from '../sessao/sessao.service.js';
import { CandidatosArgs } from './dto/candidatos.args.js';
import { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { FiltrosCandidatosInput } from './dto/filtros-candidatos.input.js';
import { ImovelComCandidatos } from './imovel-com-candidatos.model.js';
import { Interesse } from './interesse.entity.js';
import { InteresseService } from './interesse.service.js';
import { PaginaDeCandidatos } from './pagina-de-candidatos.model.js';
import { QuantidadeDeCandidatos } from './quantidade-de-candidatos.model.js';

@Resolver(() => Interesse)
export class InteresseResolver {
  constructor(
    private readonly interesseService: InteresseService,
    private readonly sessaoService: SessaoService,
  ) {}

  // Devolve só a confirmação: quem consulta os dados do candidato é o dono do imóvel (RN27).
  @Publico()
  @Mutation(() => Boolean)
  async registrarInteresse(
    @Args(
      'imovelId',
      { type: () => ID },
      new ParseUUIDPipe({ exceptionFactory: () => new ImovelIndisponivel() }),
    )
    imovelId: string,
    @Args('dados') dados: DadosInteresseInput,
    @Context() { req }: ContextoGraphql,
  ): Promise<boolean> {
    const logado = await this.sessaoService.identificar(lerToken(req));
    await this.interesseService.registrar(imovelId, dados, logado?.id);
    return true;
  }

  @Query(() => PaginaDeCandidatos, {
    description:
      'De todos os imóveis do dono, do mais recente ao mais antigo, 10 por página',
  })
  candidatos(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args() args: CandidatosArgs,
    @Args('filtros', { type: () => FiltrosCandidatosInput, nullable: true })
    filtros?: FiltrosCandidatosInput,
  ): Promise<PaginaDeCandidatos> {
    return this.interesseService.listar(donoId, filtros ?? {}, args);
  }

  @Query(() => [ImovelComCandidatos], {
    description:
      'As opções do filtro: todos os imóveis do dono com ao menos um candidato. Sem limite de propósito, porque cortar esconderia imóvel. É uma linha curta para cada um: não acrescente fotos nem listas',
  })
  imoveisComCandidatos(
    @ProprietarioLogado() { id: donoId }: Proprietario,
  ): Promise<ImovelComCandidatos[]> {
    return this.interesseService.listarImoveis(donoId);
  }

  @Query(() => [QuantidadeDeCandidatos], {
    description: 'Só os imóveis que têm ao menos um candidato',
  })
  candidatosPorImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
  ): Promise<QuantidadeDeCandidatos[]> {
    return this.interesseService.contarPorImovel(donoId);
  }

  @ResolveField(() => Boolean, {
    description:
      'Se enviou o pedido com login. Só então o dono pode abrir uma conversa com ele',
  })
  temConta(@Parent() { contaId }: Pick<Interesse, 'contaId'>): boolean {
    return contaId !== null;
  }
}
