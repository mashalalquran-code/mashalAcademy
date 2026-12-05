import { Routes } from '@angular/router';

export const wordByWordRoutes: Routes = [

  {
    path: '',

    pathMatch: 'full',

    redirectTo: '1',

  },

  {
    path: ':surahId',

    loadComponent: () =>

      import('./word-by-word')

        .then(m => m.WordByWord),

    data: {

      parentTitle: 'Islamic Studies',

      subParentTitle: 'Quran',

      childTitle: 'Word by Word',

    },

    title: 'Mashalify - Quran Word by Word',

  },

];