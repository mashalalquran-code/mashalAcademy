import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-teachers',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./teachers.html',
  styleUrl:'./teachers.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Teachers {}
