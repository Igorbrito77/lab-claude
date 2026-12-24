import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

/** Só antecipa o aviso: quem protege os dados é a API. */
export const exigirLogin: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  return (await sessao.carregar()) ? true : router.createUrlTree(['/entrar']);
};
