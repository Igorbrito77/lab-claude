import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { exigirLogin, soVisitante } from './sessao/exigir-login';

const formulario = () =>
  import('./imoveis/formulario/formulario-imovel').then((m) => m.FormularioImovel);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'entrar' },
  {
    path: 'entrar',
    canActivate: [soVisitante],
    loadComponent: () => import('./sessao/entrar/entrar').then((m) => m.Entrar),
  },
  {
    path: 'cadastro',
    canActivate: [soVisitante],
    loadComponent: () => import('./sessao/cadastro/cadastro').then((m) => m.Cadastro),
  },
  {
    path: 'imoveis',
    loadComponent: () => import('./anuncios/lista/lista-anuncios').then((m) => m.ListaAnuncios),
  },
  {
    path: 'imoveis/:id',
    loadComponent: () => import('./anuncios/detalhe/detalhe-anuncio').then((m) => m.DetalheAnuncio),
  },
  {
    path: 'imoveis/:id/conversa',
    data: { com: 'proprietario' },
    canActivate: [exigirLogin],
    loadComponent: () => import('./conversas/nova/nova-conversa').then((m) => m.NovaConversa),
  },
  {
    path: 'conversas',
    canActivate: [exigirLogin],
    loadComponent: () => import('./conversas/lista/lista-conversas').then((m) => m.ListaConversas),
  },
  {
    path: 'conversas/:id',
    canActivate: [exigirLogin],
    loadComponent: () =>
      import('./conversas/detalhe/detalhe-conversa').then((m) => m.DetalheConversa),
  },
  {
    path: 'candidatos',
    canActivate: [exigirLogin],
    loadComponent: () => import('./candidatos/candidatos').then((m) => m.Candidatos),
  },
  {
    path: 'candidatos/:id/conversa',
    data: { com: 'candidato' },
    canActivate: [exigirLogin],
    loadComponent: () => import('./conversas/nova/nova-conversa').then((m) => m.NovaConversa),
  },
  {
    path: 'meu-perfil',
    canActivate: [exigirLogin],
    loadComponent: () => import('./perfil/meu-perfil').then((m) => m.MeuPerfil),
  },
  {
    path: 'meus-imoveis',
    canActivate: [exigirLogin],
    children: [
      {
        path: '',
        loadComponent: () => import('./imoveis/lista/lista-imoveis').then((m) => m.ListaImoveis),
      },
      { path: 'novo', loadComponent: formulario },
      { path: ':id/editar', loadComponent: formulario },
      {
        // Endereço de antes da spec 007, que pode estar salvo.
        path: ':id/candidatos',
        redirectTo: ({ params }) =>
          inject(Router).createUrlTree(['/candidatos'], { queryParams: { imovel: params['id'] } }),
      },
    ],
  },
];
