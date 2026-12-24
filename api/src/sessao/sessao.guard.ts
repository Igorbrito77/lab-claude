import {
  createParamDecorator,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Proprietario } from '../proprietario/proprietario.entity.js';
import { lerToken } from './cookie.js';
import { lerRequisicao } from './requisicao.js';
import { NaoAutenticado } from './sessao.erros.js';
import { SessaoService } from './sessao.service.js';

const PUBLICO = 'publico';

/** Libera a operação para quem não fez login. Sem esta marca, toda operação exige login. */
export const Publico = () => SetMetadata(PUBLICO, true);

/** Proprietário que fez o pedido. Só existe em operação que exige login. */
export const ProprietarioLogado = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext): Proprietario => {
    const { proprietario } = lerRequisicao(contexto);
    if (!proprietario) throw new NaoAutenticado();
    return proprietario;
  },
);

/** Registrado como APP_GUARD no AppModule, então vale para toda a API. */
@Injectable()
export class SessaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessaoService: SessaoService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean | undefined>(
      PUBLICO,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (publico) return true;

    const req = lerRequisicao(contexto);
    const proprietario = await this.sessaoService.identificar(lerToken(req));
    if (!proprietario) throw new NaoAutenticado();
    req.proprietario = proprietario;
    return true;
  }
}
