import type { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext, type GqlContextType } from '@nestjs/graphql';
import type { Request, Response } from 'express';
import type { Proprietario } from '../proprietario/proprietario.entity.js';

export type RequisicaoComSessao = Request & { proprietario?: Proprietario };

/** Contexto das operações GraphQL, montado no AppModule. */
export interface ContextoGraphql {
  req: RequisicaoComSessao;
  res: Response;
}

/** A requisição HTTP, tanto em resolver quanto em controller. */
export function lerRequisicao(contexto: ExecutionContext): RequisicaoComSessao {
  return contexto.getType<GqlContextType>() === 'graphql'
    ? GqlExecutionContext.create(contexto).getContext<ContextoGraphql>().req
    : contexto.switchToHttp().getRequest<RequisicaoComSessao>();
}
