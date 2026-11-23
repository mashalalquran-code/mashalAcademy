import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { dashboardRoutingModule } from '../../feutures/dashboards.routes';



export const content: Routes = [

  {
    path: '', children: [
      ...dashboardRoutingModule.routes,

    ]
  }
];
@NgModule({
  imports: [RouterModule.forRoot(content)],

  exports: [RouterModule]
})
export class SaredRoutingModule { }
