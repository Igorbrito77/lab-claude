import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  ImovelIndisponivel,
  ImovelNaoEncontrado,
} from '../imovel/imovel.erros.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { ProprietarioLogado, Publico } from '../sessao/sessao.guard.js';
import { DadosInteresseInput } from './dto/dados-interesse.input.js';
import { Interesse } from './interesse.entity.js';
import { InteresseService } from './interesse.service.js';

@Resolver(() => Interesse)
export class InteresseResolver {
  constructor(private readonly interesseService: InteresseService) {}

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
  ): Promise<boolean> {
    await this.interesseService.registrar(imovelId, dados);
    return true;
  }

  @Query(() => [Interesse], { description: 'Do mais recente ao mais antigo' })
  candidatos(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args(
      'imovelId',
      { type: () => ID },
      new ParseUUIDPipe({ exceptionFactory: () => new ImovelNaoEncontrado() }),
    )
    imovelId: string,
  ): Promise<Interesse[]> {
    return this.interesseService.listar(donoId, imovelId);
  }
}
