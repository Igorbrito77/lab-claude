import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { DadosImovelInput } from './dto/dados-imovel.input.js';
import { Imovel } from './imovel.entity.js';
import { ImovelNaoEncontrado } from './imovel.erros.js';
import { ImovelService } from './imovel.service.js';
import { SituacaoImovel } from './situacao-imovel.enum.js';

/** Um id fora do formato não existe, então recebe a mesma resposta de um id inexistente. */
const idDeImovel = new ParseUUIDPipe({
  exceptionFactory: () => new ImovelNaoEncontrado(),
});

@Resolver(() => Imovel)
export class ImovelResolver {
  constructor(private readonly imovelService: ImovelService) {}

  @Query(() => [Imovel], { description: 'Do cadastro mais recente ao antigo' })
  imoveis(
    @Args('situacao', {
      type: () => SituacaoImovel,
      defaultValue: SituacaoImovel.ATIVO,
    })
    situacao: SituacaoImovel,
  ): Promise<Imovel[]> {
    return this.imovelService.listar(situacao);
  }

  @Query(() => Imovel)
  imovel(
    @Args('id', { type: () => ID }, idDeImovel) id: string,
  ): Promise<Imovel> {
    return this.imovelService.buscar(id);
  }

  @Mutation(() => Imovel)
  cadastrarImovel(@Args('dados') dados: DadosImovelInput): Promise<Imovel> {
    return this.imovelService.cadastrar(dados);
  }
}
