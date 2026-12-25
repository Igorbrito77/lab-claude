import { ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { PaginaArgs } from '../comum/pagina.js';
import { FiltrosImovelInput } from '../imovel/dto/filtros-imovel.input.js';
import type { Imovel } from '../imovel/imovel.entity.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { Municipio } from '../imovel/municipio.model.js';
import { PerfilPublico } from '../proprietario/perfil-publico.model.js';
import { ProprietarioService } from '../proprietario/proprietario.service.js';
import { lerToken } from '../sessao/cookie.js';
import type { ContextoGraphql } from '../sessao/requisicao.js';
import { Publico } from '../sessao/sessao.guard.js';
import { SessaoService } from '../sessao/sessao.service.js';
import { Anuncio, PaginaDeAnuncios } from './anuncio.model.js';
import { AnuncioService } from './anuncio.service.js';

const idDeAnuncio = new ParseUUIDPipe({
  exceptionFactory: () => new ImovelIndisponivel(),
});

@Publico()
@Resolver(() => Anuncio)
export class AnuncioResolver {
  constructor(
    private readonly anuncioService: AnuncioService,
    private readonly proprietarioService: ProprietarioService,
    private readonly sessaoService: SessaoService,
  ) {}

  @Query(() => PaginaDeAnuncios, {
    description: 'Do cadastro mais recente ao antigo, 16 por página',
  })
  anuncios(
    @Args() { pagina }: PaginaArgs,
    @Args('filtros', { type: () => FiltrosImovelInput, nullable: true })
    filtros?: FiltrosImovelInput,
  ): Promise<PaginaDeAnuncios> {
    return this.anuncioService.listar(filtros ?? {}, pagina);
  }

  @Query(() => [Municipio], {
    description: 'Onde há imóvel ativo, em ordem alfabética',
  })
  municipiosAnunciados(): Promise<Municipio[]> {
    return this.anuncioService.listarMunicipios();
  }

  @Query(() => Anuncio)
  anuncio(
    @Args('id', { type: () => ID }, idDeAnuncio) id: string,
  ): Promise<Anuncio> {
    return this.anuncioService.buscar(id);
  }

  @ResolveField(() => Boolean, {
    description: 'Se o imóvel é do proprietário logado. Sem login, é falso',
  })
  async meu(
    @Parent() { proprietarioId }: Pick<Imovel, 'proprietarioId'>,
    @Context() { req }: ContextoGraphql,
  ): Promise<boolean> {
    const logado = await this.sessaoService.identificar(lerToken(req));
    return logado?.id === proprietarioId;
  }
  @ResolveField(() => PerfilPublico, {
    description:
      'Uma consulta por anúncio: peça na tela do imóvel, não na lista',
  })
  proprietario(
    @Parent() { proprietarioId }: Pick<Imovel, 'proprietarioId'>,
  ): Promise<PerfilPublico> {
    return this.proprietarioService.buscarPerfilPublico(proprietarioId);
  }
}
