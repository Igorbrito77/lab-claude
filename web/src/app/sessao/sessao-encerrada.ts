import { Injector } from '@angular/core';
import { ErrorLink } from '@apollo/client/link/error';
import { lerErro } from '../comum/erro-api';
import { SessaoService } from './sessao.service';

/**
 * Leva ao login quando qualquer pedido é recusado por falta dele. Recebe o Injector porque o
 * SessaoService depende do Apollo, que ainda está sendo criado aqui.
 */
export function linkDeSessaoEncerrada(injector: Injector): ErrorLink {
  return new ErrorLink(({ error }) => {
    if (lerErro(error).codigo === 'NAO_AUTENTICADO') void injector.get(SessaoService).encerrada();
  });
}
