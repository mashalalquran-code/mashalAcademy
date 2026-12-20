import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-manager',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./manager.html',
  styleUrl:'./manager.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Manager {}
