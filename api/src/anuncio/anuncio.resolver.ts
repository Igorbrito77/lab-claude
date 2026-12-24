import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { Publico } from '../sessao/sessao.guard.js';
import { Anuncio } from './anuncio.model.js';
import { AnuncioService } from './anuncio.service.js';

const idDeAnuncio = new ParseUUIDPipe({
  exceptionFactory: () => new ImovelIndisponivel(),
});

@Publico()
@Resolver(() => Anuncio)
export class AnuncioResolver {
  constructor(private readonly anuncioService: AnuncioService) {}

  @Query(() => [Anuncio], { description: 'Do cadastro mais recente ao antigo' })
  anuncios(): Promise<Anuncio[]> {
    return this.anuncioService.listar();
  }

  @Query(() => Anuncio)
  anuncio(
    @Args('id', { type: () => ID }, idDeAnuncio) id: string,
  ): Promise<Anuncio> {
    return this.anuncioService.buscar(id);
  }
}
