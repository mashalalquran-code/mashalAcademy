import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-admin',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./admin.html',
  styleUrl:'./admin.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Admin {}
