import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';

@Component({
  selector:'app-finance',
  standalone:true,
  imports:[WorkspaceDashboard],
  templateUrl:'./finance.html',
  styleUrl:'./finance.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Finance {}
