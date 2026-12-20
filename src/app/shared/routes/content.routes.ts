import type {
  Routes,
} from '@angular/router';

import {
  admin,
} from '../../feutures/dashboards.routes';

import {
  accountRoutes,
} from '../../feutures/account/account.routes';

import {
  academicRoutes,
} from '../../feutures/academic/academic.routes';

import {
  studentManagementRoutes,
} from '../../feutures/student-management/student-management.routes';


import { teacherManagementRoutes } from '../../feutures/teacher-management/teacher-management.routes';

export const content: Routes = [

  // Old bookmarks from the original sales template and student menu.
  { path: 'dashboards/sales', pathMatch:'full', redirectTo:'/auth/login' },
  { path: 'students/feedback-complaints', pathMatch:'full', redirectTo:'/teacher-management/student-feedback' },
  { path: 'students/teacher-feedback', pathMatch:'full', redirectTo:'/teacher-management/student-feedback' },
  { path: 'students/settings', pathMatch:'full', redirectTo:'/account/security' },
  ...admin,

  ...accountRoutes,

  ...academicRoutes,

  ...studentManagementRoutes,
  ...teacherManagementRoutes,

];