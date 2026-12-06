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

      // =====================================
      // ADMIN ROUTES
      // =====================================

      {
        path: 'admin',

        canActivate: [roleGuard],

        data: {
          roles: ['admin'],
        },

        children: [

          // =================================
          // ADMIN DASHBOARD
          // =================================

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

          // =================================
          // LEGACY CREATE STUDENT REDIRECT
          // =================================

          {
            path: 'create-student',

            pathMatch: 'full',

            redirectTo: '/student-management/create',

          },

          // =================================
          // SECURITY DASHBOARD
          // =================================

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

      // =====================================
      // FINANCE DASHBOARD
      // =====================================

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

      // =====================================
      // HR DASHBOARD
      // =====================================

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

      // =====================================
      // MANAGER DASHBOARD
      // =====================================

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

      // =====================================
      // STUDENT ROUTES
      // =====================================

      {
        path: 'students',

        canActivate: [roleGuard],

        canActivateChild: [roleGuard],

        data: {

          roles: ['student'],

        },

        children: [

          // =================================
          // STUDENT DASHBOARD
          // =================================

          {
            path: '',

            pathMatch: 'full',

            loadComponent: () =>
              import('./students/dashboard/students')
                .then(m => m.Students),

            data: {

              roles: ['student'],

              parentTitle: 'pageHeader.dashboards',

              subParentTitle: '',

              childTitle: 'pageHeader.students',

            },

            title: 'Mashalify - Students',

          },

          // =================================
          // MY COURSES
          // =================================

          {
            path: 'my-courses',

            loadComponent: () =>
              import('./students/my-courses/my-courses')
                .then(m => m.MyCourses),

            data: {

              roles: ['student'],

              parentTitle: 'Students',

              subParentTitle: '',

              childTitle: 'My Courses',

            },

            title: 'Mashalify - My Courses',

          },

        ],

      },

      // =====================================
      // TEACHER DASHBOARD
      // =====================================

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

      // =====================================
      // PARENT DASHBOARD
      // =====================================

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


// =====================================
// DASHBOARD ROUTING MODULE
// =====================================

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