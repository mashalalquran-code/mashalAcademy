import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import {
  accountRoutes,
} from '../../feutures/account/account.routes';

import {
  dashboardRoutingModule,
} from '../../feutures/dashboards.routes';

export const content: Routes = [
  ...dashboardRoutingModule.routes,
  ...accountRoutes,
];

@NgModule({
  imports: [RouterModule.forChild(content)],
  exports: [RouterModule],
})
export class SharedRoutingModule {}