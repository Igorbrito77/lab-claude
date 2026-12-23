import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio) },
  {
    path: 'imoveis',
    loadComponent: () => import('./imoveis/lista/lista-imoveis').then((m) => m.ListaImoveis),
  },
];
