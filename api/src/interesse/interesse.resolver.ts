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
import { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { Interesse } from './interesse.entity.js';
import { InteresseService } from './interesse.service.js';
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

  @Query(() => [Interesse], {
    description: 'De todos os imóveis do dono, do mais recente ao mais antigo',
  })
  candidatos(
    @ProprietarioLogado() { id: donoId }: Proprietario,
  ): Promise<Interesse[]> {
    return this.interesseService.listar(donoId);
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
    description: 'Se o dono já viu este candidato',
  })
  lido(@Parent() { lidoEm }: Interesse): boolean {
    return lidoEm !== null;
  }
}
