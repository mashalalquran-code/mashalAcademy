import type {
  Routes,
} from '@angular/router';

import {
  permissionGuard,
} from '../../shared/authorization/guards/permission.guard';

import {
  PERMISSIONS,
} from '../../shared/authorization/constants/permissions.constants';


export const studentManagementRoutes: Routes = [

  {

    path: 'student-management',

    children: [

      // =================================
      // DEFAULT ROUTE
      // =================================

      {

        path: '',

        pathMatch: 'full',

        redirectTo: 'list',

      },


      // =================================
      // ALL STUDENTS
      // =================================

      {

        path: 'list',

        canActivate: [
          permissionGuard,
        ],

        data: {

          permissions: [
            PERMISSIONS.STUDENTS.READ,
          ],

          permissionMode: 'all',

          parentTitle: 'Student Management',

          subParentTitle: '',

          childTitle: 'All Students',

        },

        loadComponent: () =>

          import(
            './pages/student-list/student-list'
          ).then(m => m.StudentList),

        title: 'Mashalify - All Students',

      },


      // =================================
      // CREATE STUDENT
      // =================================

      {

        path: 'create',

        canActivate: [
          permissionGuard,
        ],

        data: {

          permissions: [

            PERMISSIONS.STUDENTS.CREATE,

            PERMISSIONS.ACCOUNTS.CREATE,

            PERMISSIONS.LOOKUPS.READ,

          ],

          permissionMode: 'all',

          parentTitle: 'Student Management',

          subParentTitle: '',

          childTitle: 'Create Student',

        },

        loadComponent: () =>

          import(
            './pages/create-student/create-student'
          ).then(m => m.CreateStudent),

        title: 'Mashalify - Create Student',

      },


      // =================================
      // STUDENT PROFILE
      // =================================

      {

        path: 'profile/:id',

        canActivate: [
          permissionGuard,
        ],

        data: {

          permissions: [
            PERMISSIONS.STUDENTS.READ,
          ],

          permissionMode: 'all',

          parentTitle: 'Student Management',

          subParentTitle: 'All Students',

          childTitle: 'Student Profile',

        },

        loadComponent: () =>

          import(
            './pages/student-profile/student-profile'
          ).then(m => m.StudentProfile),

        title: 'Mashalify - Student Profile',

      },


      // =================================
      // EDIT STUDENT
      // =================================

      {

        path: 'edit/:id',

        canActivate: [
          permissionGuard,
        ],

        data: {

          permissions: [

            PERMISSIONS.STUDENTS.READ,

            PERMISSIONS.STUDENTS.UPDATE,

          ],

          permissionMode: 'all',

          parentTitle: 'Student Management',

          subParentTitle: 'All Students',

          childTitle: 'Edit Student',

        },

        loadComponent: () =>

          import(
            './pages/edit-student/edit-student'
          ).then(m => m.EditStudent),

        title: 'Mashalify - Edit Student',

      },

    ],

  },

];