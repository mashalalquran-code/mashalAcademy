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


export const content: Routes = [

  ...admin,

  ...accountRoutes,

  ...academicRoutes,

  ...studentManagementRoutes,

];