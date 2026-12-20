import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-students',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./students.html',
  styleUrl:'./students.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Students {}
