import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { ProprietarioLogado } from '../sessao/sessao.guard.js';
import { NotificacoesLidasArgs } from './dto/notificacoes-lidas.args.js';
import { Notificacao } from './notificacao.model.js';
import { NotificacaoService } from './notificacao.service.js';

@Resolver(() => Notificacao)
export class NotificacaoResolver {
  constructor(private readonly notificacaoService: NotificacaoService) {}

  @Query(() => [Notificacao], {
    description: 'As 20 mais recentes, da mais nova para a mais antiga',
  })
  notificacoes(
    @ProprietarioLogado() { id: donoId }: Proprietario,
  ): Promise<Notificacao[]> {
    return this.notificacaoService.listar(donoId);
  }

  @Query(() => Int, { description: 'Todas, e não só as que cabem na lista' })
  notificacoesNaoLidas(
    @ProprietarioLogado() { id: donoId }: Proprietario,
  ): Promise<number> {
    return this.notificacaoService.contarNaoLidas(donoId);
  }

  @Mutation(() => Int, {
    description: 'Devolve quantas notificações continuam não lidas',
  })
  marcarNotificacoesComoLidas(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @Args() { ids }: NotificacoesLidasArgs,
  ): Promise<number> {
    return this.notificacaoService.marcarComoLidas(donoId, ids);
  }
}
