import { Routes } from '@angular/router';
import { exigirLogin, soVisitante } from './sessao/exigir-login';

const formulario = () =>
  import('./imoveis/formulario/formulario-imovel').then((m) => m.FormularioImovel);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'imoveis' },
  { path: 'entrar', loadComponent: () => import('./sessao/entrar/entrar').then((m) => m.Entrar) },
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
        path: ':id/candidatos',
        loadComponent: () => import('./imoveis/candidatos/candidatos').then((m) => m.Candidatos),
      },
    ],
  },
];
