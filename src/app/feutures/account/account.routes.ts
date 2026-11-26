import { Routes } from '@angular/router';

import {
  authGuard,
} from '../../shared/guards/auth.guard';

export const accountRoutes: Routes = [

  {
    path: 'account',

    canActivate: [authGuard],

    children: [

      {
        path: '',

        pathMatch: 'full',

        redirectTo: 'security',
      },

      {
        path: 'security',

        loadComponent: () =>
          import('./security/security')
            .then(m => m.Security),

        data: {
          parentTitle: 'Account',
          subParentTitle: '',
          childTitle: 'Security',
        },

        title: 'Mashalify - Account Security',
      },

    ],
  },

];