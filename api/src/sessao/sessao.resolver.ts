import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { apagarToken, gravarToken, lerToken } from './cookie.js';
import { CredenciaisInput } from './dto/credenciais.input.js';
import type { ContextoGraphql } from './requisicao.js';
import { Publico } from './sessao.guard.js';
import { SessaoService } from './sessao.service.js';

@Publico()
@Resolver(() => Proprietario)
export class SessaoResolver {
  constructor(private readonly sessaoService: SessaoService) {}

  @Query(() => Proprietario, {
    nullable: true,
    description: 'Proprietário logado, ou nulo se não houver login em vigor',
  })
  eu(@Context() { req }: ContextoGraphql): Promise<Proprietario | null> {
    return this.sessaoService.identificar(lerToken(req));
  }

  @Mutation(() => Proprietario, {
    description: 'Grava o cookie de sessão, válido por 8 horas',
  })
  async entrar(
    @Args('dados') dados: CredenciaisInput,
    @Context() { res }: ContextoGraphql,
  ): Promise<Proprietario> {
    const { proprietario, token, expiraEm } =
      await this.sessaoService.entrar(dados);
    gravarToken(res, token, expiraEm);
    return proprietario;
  }

  @Mutation(() => Boolean)
  async sair(@Context() { req, res }: ContextoGraphql): Promise<boolean> {
    await this.sessaoService.sair(lerToken(req));
    apagarToken(res);
    return true;
  }
}
