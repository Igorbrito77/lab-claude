import { inject } from '@angular/core';
import { CanActivateFn, IsActiveMatchOptions, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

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
      if (!logado && router.isActive(url, MESMA_TELA)) void router.navigateByUrl('/entrar');
    });
  }
  return proprietario === null ? router.createUrlTree(['/entrar']) : true;
};

/** Para telas que não fazem sentido com login, como o cadastro. */
export const soVisitante: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  return (await sessao.carregar()) ? router.createUrlTree(['/meus-imoveis']) : true;
};
