import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes,
} from '@angular/router';

import {
  roleGuard,
} from '../shared/guards/role.guard';

export const admin: Routes = [
  {
    path: 'dashboards',

    children: [

      // Admin

      {
        path: 'admin',

        canActivate: [roleGuard],

        data: {
          roles: ['admin'],
        },

        children: [

          // Admin Dashboard

          {
            path: '',
            pathMatch: 'full',

            loadComponent: () =>
              import('./admin/dashboard/admin')
                .then(m => m.Admin),

            data: {
              parentTitle: 'pageHeader.dashboards',
              subParentTitle: '',
              childTitle: 'pageHeader.admin',
            },

            title: 'Mashalify - Admin',
          },

          // Create Student

          {
            path: 'create-student',

            canActivate: [roleGuard],

            loadComponent: () =>
              import(
                './admin/create-student/create-student'
              ).then(m => m.CreateStudent),

            data: {
              roles: ['admin'],

              parentTitle: 'pageHeader.dashboards',

              subParentTitle: 'pageHeader.admin',

              childTitle: 'pageHeader.create-student',
            },

            title: 'Mashalify - Create Student',
          },

          // Security Dashboard

          {
            path: 'security',

            canActivate: [roleGuard],

            loadComponent: () =>
              import(
                './admin/security/security-dashboard'
              ).then(m => m.SecurityDashboard),

            data: {
              roles: ['admin'],

              parentTitle: 'Administration',

              subParentTitle: 'Admin',

              childTitle: 'Security Dashboard',
            },

            title: 'Mashalify - Security Dashboard',
          },

        ],
      },

      // Finance

      {
        path: 'finance',

        canActivate: [roleGuard],

        data: {
          roles: ['finance'],
        },

        loadComponent: () =>
          import('./finance/dashboard/finance')
            .then(m => m.Finance),

        title: 'Mashalify - Finance',
      },

      // HR

      {
        path: 'HR',

        canActivate: [roleGuard],

        data: {
          roles: ['hr'],
        },

        loadComponent: () =>
          import('./HR/dashboard/HR')
            .then(m => m.HR),

        title: 'Mashalify - HR',
      },

      // Manager

      {
        path: 'manager',

        canActivate: [roleGuard],

        data: {
          roles: ['manager'],
        },

        loadComponent: () =>
          import('./manager/dashboard/manager')
            .then(m => m.Manager),

        title: 'Mashalify - Manager',
      },

      // Student

      {
        path: 'students',

        canActivate: [roleGuard],

        data: {
          roles: ['student'],
        },

        loadComponent: () =>
          import('./students/dashboard/students')
            .then(m => m.Students),

        title: 'Mashalify - Students',
      },

      // Teacher

      {
        path: 'teachers',

        canActivate: [roleGuard],

        data: {
          roles: ['teacher'],
        },

        loadComponent: () =>
          import('./teachers/dashboard/teachers')
            .then(m => m.Teachers),

        title: 'Mashalify - Teachers',
      },

      // Parent

      {
        path: 'parent',

        canActivate: [roleGuard],

        data: {
          roles: ['parent'],
        },

        loadComponent: () =>
          import('./parent/dashboard/parent')
            .then(m => m.Parent),

        title: 'Mashalify - Parent',
      },

    ],
  },
];

@NgModule({
  imports: [
    RouterModule.forChild(admin),
  ],

  exports: [
    RouterModule,
  ],
})
export class dashboardRoutingModule {

  static routes = admin;

}