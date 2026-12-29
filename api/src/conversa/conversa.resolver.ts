import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PaginaArgs } from '../comum/pagina.js';
import { ImovelIndisponivel } from '../imovel/imovel.erros.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { ProprietarioLogado } from '../sessao/sessao.guard.js';
import {
  CandidatoNaoEncontrado,
  ConversaNaoEncontrada,
} from './conversa.erros.js';
import {
  ConversaDoParticipante,
  InicioDeConversa,
  PaginaDeConversas,
} from './conversa.model.js';
import { ConversaService } from './conversa.service.js';
import { DadosMensagemInput } from './dto/dados-mensagem.input.js';
import { TrechoDaConversaArgs } from './dto/trecho-da-conversa.args.js';
import { Mensagem } from './mensagem.entity.js';

/** Um id fora do formato não existe, então recebe a mesma resposta de um id inexistente. */
const idDeConversa = new ParseUUIDPipe({
  exceptionFactory: () => new ConversaNaoEncontrada(),
});
const idDeImovel = new ParseUUIDPipe({
  exceptionFactory: () => new ImovelIndisponivel(),
});
const idDeCandidato = new ParseUUIDPipe({
  exceptionFactory: () => new CandidatoNaoEncontrado(),
});

@Resolver(() => ConversaDoParticipante)
export class ConversaResolver {
  constructor(private readonly conversaService: ConversaService) {}

  @Query(() => PaginaDeConversas, {
    description:
      'As da pessoa logada, da mensagem mais nova à mais antiga, 10 por página',
  })
  conversas(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args() { pagina }: PaginaArgs,
  ): Promise<PaginaDeConversas> {
    return this.conversaService.listar(contaId, pagina);
  }

  @Query(() => Int, { description: 'De todas as conversas' })
  mensagensNaoLidas(
    @ProprietarioLogado() { id: contaId }: Proprietario,
  ): Promise<number> {
    return this.conversaService.contarNaoLidas(contaId);
  }

  @Query(() => ConversaDoParticipante)
  conversa(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('id', { type: () => ID }, idDeConversa) id: string,
  ): Promise<ConversaDoParticipante> {
    return this.conversaService.buscar(contaId, id);
  }

  @Query(() => InicioDeConversa, {
    description:
      'Com quem anuncia o imóvel, que só serve para dizer quem é a pessoa',
  })
  conversaComProprietario(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('imovelId', { type: () => ID }, idDeImovel) imovelId: string,
  ): Promise<InicioDeConversa> {
    return this.conversaService.buscarComProprietario(contaId, imovelId);
  }

  @Query(() => InicioDeConversa, {
    description:
      'Com quem pediu para alugar um imóvel da pessoa logada. Só quando o candidato tem conta',
  })
  conversaComCandidato(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('candidatoId', { type: () => ID }, idDeCandidato) candidatoId: string,
  ): Promise<InicioDeConversa> {
    return this.conversaService.buscarComCandidato(contaId, candidatoId);
  }

  @Query(() => [Mensagem], {
    description:
      'Até 30, da mais antiga à mais nova. Sem antesDe nem depoisDe, as últimas',
  })
  mensagens(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('conversaId', { type: () => ID }, idDeConversa) conversaId: string,
    @Args() trecho: TrechoDaConversaArgs,
  ): Promise<Mensagem[]> {
    return this.conversaService.listarMensagens(contaId, conversaId, trecho);
  }

  @Mutation(() => ID, {
    description:
      'Devolve o id da conversa. Se as duas pessoas já tiverem uma, a mensagem entra nela',
  })
  iniciarConversaComProprietario(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('imovelId', { type: () => ID }, idDeImovel) imovelId: string,
    @Args('dados') { texto }: DadosMensagemInput,
  ): Promise<string> {
    return this.conversaService.iniciarComProprietario(
      contaId,
      imovelId,
      texto,
    );
  }

  @Mutation(() => ID, {
    description:
      'Devolve o id da conversa. Se as duas pessoas já tiverem uma, a mensagem entra nela',
  })
  iniciarConversaComCandidato(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('candidatoId', { type: () => ID }, idDeCandidato) candidatoId: string,
    @Args('dados') { texto }: DadosMensagemInput,
  ): Promise<string> {
    return this.conversaService.iniciarComCandidato(
      contaId,
      candidatoId,
      texto,
    );
  }

  @Mutation(() => Boolean)
  async enviarMensagem(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('conversaId', { type: () => ID }, idDeConversa) conversaId: string,
    @Args('dados') { texto }: DadosMensagemInput,
  ): Promise<boolean> {
    await this.conversaService.enviar(contaId, conversaId, texto);
    return true;
  }

  @Mutation(() => Int, {
    description:
      'Marca todas até o número informado. Devolve quantas continuam não lidas, em todas as conversas',
  })
  marcarConversaComoLida(
    @ProprietarioLogado() { id: contaId }: Proprietario,
    @Args('conversaId', { type: () => ID }, idDeConversa) conversaId: string,
    @Args('ate', { type: () => Int, description: 'Número da última mostrada' })
    ate: number,
  ): Promise<number> {
    return this.conversaService.marcarComoLida(contaId, conversaId, ate);
  }
}
