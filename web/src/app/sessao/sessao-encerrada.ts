import { Injector } from '@angular/core';
import { ErrorLink } from '@apollo/client/link/error';
import { lerErro } from '../comum/erro-api';
import { SessaoService } from './sessao.service';

/**
 * Contexto do pedido que a página faz sozinha. Se ele for recusado, a sessão acaba, mas a pessoa continua
 * na tela em que está e não perde o que preencheu.
 */
export const EM_SEGUNDO_PLANO = { emSegundoPlano: true };

/**
 * Leva ao login quando qualquer pedido da pessoa é recusado por falta dele. Recebe o Injector porque o
 * SessaoService depende do Apollo, que ainda está sendo criado aqui.
 */
export function linkDeSessaoEncerrada(injector: Injector): ErrorLink {
  return new ErrorLink(({ error, operation }) => {
    if (lerErro(error).codigo !== 'NAO_AUTENTICADO') return;
    void injector.get(SessaoService).encerrada(!operation.getContext()['emSegundoPlano']);
  });
}
