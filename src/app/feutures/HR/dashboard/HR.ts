import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-HR',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./HR.html',
  styleUrl:'./HR.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class HR {}
