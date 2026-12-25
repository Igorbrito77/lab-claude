import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PaginaArgs } from '../comum/pagina.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { ProprietarioLogado } from '../sessao/sessao.guard.js';
import { DadosImovelInput } from './dto/dados-imovel.input.js';
import { FiltrosImovelInput } from './dto/filtros-imovel.input.js';
import { Imovel } from './imovel.entity.js';
import { ImovelNaoEncontrado } from './imovel.erros.js';
import { ImovelService } from './imovel.service.js';
import { Municipio } from './municipio.model.js';
import { PaginaDeImoveis } from './pagina-de-imoveis.model.js';
import { SituacaoImovel } from './situacao-imovel.enum.js';

/** Um id fora do formato não existe, então recebe a mesma resposta de um id inexistente. */
const idDeImovel = new ParseUUIDPipe({
  exceptionFactory: () => new ImovelNaoEncontrado(),
});

@Resolver(() => Imovel)
export class ImovelResolver {
  constructor(private readonly imovelService: ImovelService) {}

  @Query(() => PaginaDeImoveis, {
    description: 'Do cadastro mais recente ao antigo, 16 por página',
  })
  meusImoveis(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args() { pagina }: PaginaArgs,
    @Args('situacao', {
      type: () => SituacaoImovel,
      defaultValue: SituacaoImovel.ATIVO,
    })
    situacao: SituacaoImovel,
    @Args('filtros', { type: () => FiltrosImovelInput, nullable: true })
    filtros?: FiltrosImovelInput,
  ): Promise<PaginaDeImoveis> {
    return this.imovelService.listar(donoId, situacao, filtros ?? {}, pagina);
  }

  @Query(() => [Municipio], {
    description: 'Onde o proprietário logado tem imóvel, em ordem alfabética',
  })
  meusMunicipios(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('situacao', {
      type: () => SituacaoImovel,
      defaultValue: SituacaoImovel.ATIVO,
    })
    situacao: SituacaoImovel,
  ): Promise<Municipio[]> {
    return this.imovelService.listarMunicipios(donoId, situacao);
  }

  @Query(() => Imovel)
  meuImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('id', { type: () => ID }, idDeImovel) id: string,
  ): Promise<Imovel> {
    return this.imovelService.buscar(donoId, id);
  }

  @Mutation(() => Imovel)
  cadastrarImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('dados') dados: DadosImovelInput,
  ): Promise<Imovel> {
    return this.imovelService.cadastrar(donoId, dados);
  }

  @Mutation(() => Imovel, {
    description:
      'Substitui todos os dados: campo opcional não enviado fica vazio',
  })
  editarImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('id', { type: () => ID }, idDeImovel) id: string,
    @Args('dados') dados: DadosImovelInput,
  ): Promise<Imovel> {
    return this.imovelService.editar(donoId, id, dados);
  }

  @Mutation(() => Imovel)
  inativarImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('id', { type: () => ID }, idDeImovel) id: string,
  ): Promise<Imovel> {
    return this.imovelService.mudarSituacao(donoId, id, SituacaoImovel.INATIVO);
  }

  @Mutation(() => Imovel)
  reativarImovel(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args('id', { type: () => ID }, idDeImovel) id: string,
  ): Promise<Imovel> {
    return this.imovelService.mudarSituacao(donoId, id, SituacaoImovel.ATIVO);
  }
}
