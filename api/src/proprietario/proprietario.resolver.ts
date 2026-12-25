import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import { gravarToken } from '../sessao/cookie.js';
import type { ContextoGraphql } from '../sessao/requisicao.js';
import { ProprietarioLogado, Publico } from '../sessao/sessao.guard.js';
import { SessaoService } from '../sessao/sessao.service.js';
import { DadosCadastroInput } from './dto/dados-cadastro.input.js';
import { DadosPerfilInput } from './dto/dados-perfil.input.js';
import { Perfil } from './perfil.model.js';
import { Proprietario } from './proprietario.entity.js';
import { ProprietarioService } from './proprietario.service.js';

@Resolver(() => Perfil)
export class ProprietarioResolver {
  constructor(
    private readonly proprietarioService: ProprietarioService,
    private readonly sessaoService: SessaoService,
  ) {}

  @Publico()
  @Mutation(() => Proprietario, {
    description: 'Cria a conta e já entra: grava o cookie de sessão',
  })
  async cadastrarProprietario(
    @Args('dados') dados: DadosCadastroInput,
    @Context() { res }: ContextoGraphql,
  ): Promise<Proprietario> {
    const proprietario = await this.proprietarioService.cadastrar(dados);
    const { token, expiraEm } = await this.sessaoService.abrir(proprietario.id);
    gravarToken(res, token, expiraEm);
    return proprietario;
  }

  @Query(() => Perfil)
  meuPerfil(@ProprietarioLogado() { id }: Proprietario): Promise<Perfil> {
    return this.proprietarioService.buscarPerfil(id);
  }

  @Mutation(() => Perfil, {
    description:
      'Substitui todos os dados: campo opcional não enviado fica vazio',
  })
  editarPerfil(
    @ProprietarioLogado() { id }: Proprietario,
    @Args('dados') dados: DadosPerfilInput,
  ): Promise<Perfil> {
    return this.proprietarioService.editarPerfil(id, dados);
  }
}
