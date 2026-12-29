import { inject } from '@angular/core';
import { CanActivateFn, IsActiveMatchOptions, Router } from '@angular/router';
import { SessaoService } from './sessao.service';
import { lerVoltar, loginPedidoEm } from './voltar';

/** A mesma tela, mesmo que os filtros dela no endereço tenham mudado. */
const MESMA_TELA: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};

/**
 * Só antecipa o aviso: quem protege os dados é a API. Se ela não responder, a tela abre para mostrar a
 * falha e o "Tentar de novo" dela, e o login só é pedido quando se souber que ele falta.
 */
export const exigirLogin: CanActivateFn = async (_rota, { url }) => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  const proprietario = await sessao.carregar();
  if (proprietario === undefined) {
    sessao.resposta.subscribe((logado) => {
      if (!logado && router.isActive(url, MESMA_TELA)) {
        void router.navigateByUrl(loginPedidoEm(url));
      }
    });
  }
  return proprietario === null ? router.parseUrl(loginPedidoEm(url)) : true;
};

/** Para telas que não fazem sentido com login: ele próprio e o cadastro. */
export const soVisitante: CanActivateFn = async ({ queryParamMap }) => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  if (!(await sessao.carregar())) return true;
  return router.parseUrl(lerVoltar(queryParamMap.get('voltar')) ?? '/meus-imoveis');
};
