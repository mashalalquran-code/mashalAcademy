import { NgModule } from '@angular/core';

import {
  RouterModule,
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

export const content: Routes = [

  ...admin,

  ...accountRoutes,

  ...academicRoutes,

];

@NgModule({

  imports: [
    RouterModule.forChild(content),
  ],

  exports: [
    RouterModule,
  ],

})
export class SharedRoutingModule {}