import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorkspaceDashboard } from '../../workspace-dashboard/workspace-dashboard';
@Component({selector:'app-parent',standalone:true,imports:[WorkspaceDashboard],template:'<app-workspace-dashboard/>',styles:[':host{display:block;width:100%;min-width:0}'],changeDetection:ChangeDetectionStrategy.OnPush})
export class Parent {}
