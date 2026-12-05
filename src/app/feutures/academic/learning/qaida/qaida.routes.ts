import type { Routes } from '@angular/router';

export const qaidaRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'noorani/1' },
  { path: 'noorani', pathMatch: 'full', redirectTo: 'noorani/1' },
  {
    path: ':qaidaId/:lessonId',
    loadComponent: () => import('./reader/qaida-reader').then(m => m.QaidaReader),
    title: 'Mashalify - Qaida Learning',
  },
];
