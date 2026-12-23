import { Routes } from '@angular/router';

const formulario = () =>
  import('./imoveis/formulario/formulario-imovel').then((m) => m.FormularioImovel);

export const routes: Routes = [
  { path: '', loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio) },
  {
    path: 'imoveis',
    loadComponent: () => import('./imoveis/lista/lista-imoveis').then((m) => m.ListaImoveis),
  },
  { path: 'imoveis/novo', loadComponent: formulario },
  { path: 'imoveis/:id/editar', loadComponent: formulario },
];
