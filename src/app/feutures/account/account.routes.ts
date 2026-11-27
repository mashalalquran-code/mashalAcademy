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

      {
        path: 'change-password',

        loadComponent: () =>
          import(
            './change-password/change-password'
          ).then(m => m.ChangePassword),

        data: {

          parentTitle: 'Account',

          subParentTitle: 'Security',

          childTitle: 'Change Password',

        },

        title: 'Mashalify - Change Password',
      },

    ],

  },

];