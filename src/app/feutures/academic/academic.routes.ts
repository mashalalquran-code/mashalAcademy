import { Routes } from '@angular/router';

import {

  roleGuard,

} from '../../shared/guards/role.guard';


export const academicRoutes: Routes = [

  {
    path: 'academic',

    children: [

      // =====================================
      // QURAN READING
      // =====================================

      {
        path: 'quran/reading',

        canActivate: [roleGuard],

        data: {

          roles: [

            'admin',

            'teacher',

            'student',

          ],

        },

        loadChildren: () =>

          import(
            './learning/quran/reading/reading.routes'
          ).then(m => m.readingRoutes),

      },
{
  path: 'qaida',

  canActivate: [roleGuard],

  data: {
    roles: [
      'admin',
      'teacher',
      'student',
    ],
  },

  loadChildren: () =>
    import('./learning/qaida/qaida.routes')
      .then(m => m.qaidaRoutes),
},

      // =====================================
      // QURAN WORD BY WORD
      // =====================================

      {
        path: 'quran/word-by-word',

        canActivate: [roleGuard],

        data: {

          roles: [

            'admin',

            'teacher',

            'student',

          ],

        },

        loadChildren: () =>

          import(
            './learning/quran/word-by-word/word-by-word.routes'
          ).then(m => m.wordByWordRoutes),

      },

    ],

  },

];