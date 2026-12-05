import { Routes } from '@angular/router';

export const readingRoutes: Routes = [

  {
    path: '',
    pathMatch: 'full',
    redirectTo: '1',
  },

  {
    path: ':surahId',

    loadComponent: () =>
      import('./reading')
        .then(m => m.Reading),

    data: {
      parentTitle: 'Islamic Studies',
      subParentTitle: 'Quran',
      childTitle: 'Quran Reading',
    },

    title: 'Mashalify - Quran Reading',
  },

];