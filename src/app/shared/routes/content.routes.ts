import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes,
} from '@angular/router';

import {
  accountRoutes,
} from '../../feutures/account/account.routes';

import {
  admin,
} from '../../feutures/dashboards.routes';

export const content: Routes = [

  ...admin,

  ...accountRoutes,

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