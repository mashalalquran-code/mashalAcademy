import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PermissionService } from '../../shared/authorization/services/permission.service';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
import { availableWorkspaceLinks } from '../../shared/constants/workspace-links';
@Component({selector:'app-teacher-workspace',standalone:true,imports:[RouterLink],templateUrl:'./workspace.html',styleUrl:'./teacher-management.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class TeacherWorkspace {
  readonly permissions=inject(PermissionService);
  private readonly auth=inject(AcademyAuthService);
  readonly links=computed(()=>availableWorkspaceLinks(this.auth.role(),this.permissions.ready()?this.permissions.permissionCodes():[]).filter(l=>['Teacher management','Compliance'].includes(l.section)&&l.path!=='/teacher-management'));
}
