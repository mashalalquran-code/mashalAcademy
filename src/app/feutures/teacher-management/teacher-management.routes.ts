import type { Routes } from '@angular/router';
import { roleGuard } from '../../shared/guards/role.guard';
import { permissionGuard } from '../../shared/authorization/guards/permission.guard';
import { PERMISSIONS } from '../../shared/authorization/constants/permissions.constants';
import { TEACHER_WORKSPACE_PERMISSIONS } from '../../shared/constants/workspace-links';
const access = { roles: ['admin', 'hr'], permissions: [PERMISSIONS.TEACHERS.CREATE, PERMISSIONS.ACCOUNTS.CREATE, PERMISSIONS.LOOKUPS.READ], permissionMode: 'all', parentTitle: 'Teacher Management' };
export const teacherManagementRoutes: Routes = [{ path: 'teacher-management', children: [
  { path: '', pathMatch: 'full', canActivate: [roleGuard, permissionGuard], data: {...access, permissions: TEACHER_WORKSPACE_PERMISSIONS, permissionMode:'any', childTitle: 'Workspace'}, loadComponent: () => import('./workspace').then(m => m.TeacherWorkspace) },
  { path: 'create', canActivate: [roleGuard, permissionGuard], data: {...access, childTitle: 'Register Teacher'}, loadComponent: () => import('./create-teacher').then(m => m.CreateTeacher) },
  { path: 'onboarding', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:[PERMISSIONS.TEACHERS.INVITE], childTitle:'Teacher Onboarding'}, loadComponent: () => import('./onboarding').then(m => m.TeacherOnboarding) },
  { path: 'directory', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.read'], childTitle:'All teachers'}, loadComponent: () => import('./teacher-directory').then(m => m.TeacherDirectory) },
  { path: 'contracts', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.contracts.manage'], childTitle:'Contracts and compliance'}, loadComponent: () => import('./contract-office').then(m => m.ContractOffice) },
  { path: 'complaints', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.feedback.read'], childTitle:'Confidential complaints'}, loadComponent: () => import('./office-feedback').then(m => m.OfficeFeedback) },
  { path: 'investigations', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.investigations.read'], childTitle:'Investigations'}, loadComponent: () => import('./office-investigations').then(m => m.OfficeInvestigations) },
  { path: 'discipline', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.discipline.read'], childTitle:'Disciplinary center'}, loadComponent: () => import('./office-discipline').then(m => m.OfficeDiscipline) },
  { path: 'health', canActivate: [roleGuard, permissionGuard], data: {...access, permissions:['teachers.health.read'], childTitle:'Teacher account health'}, loadComponent: () => import('./office-health').then(m => m.OfficeHealth) },
  { path: 'my-discipline', canActivate: [roleGuard], data: {roles:['teacher'], parentTitle:'Teacher Portal', childTitle:'Disciplinary notices'}, loadComponent: () => import('./teacher-discipline').then(m => m.TeacherDiscipline) },
  { path: 'my-investigations', canActivate: [roleGuard], data: {roles:['teacher'], parentTitle:'Teacher Portal', childTitle:'Official notices'}, loadComponent: () => import('./teacher-investigations').then(m => m.TeacherInvestigations) },
  { path: 'student-feedback', canActivate: [roleGuard], data: {roles:['student'], parentTitle:'Student Support', childTitle:'My complaints'}, loadComponent: () => import('./student-feedback').then(m => m.StudentFeedback) },
  { path: 'my-documents', canActivate: [roleGuard], data: {roles:['teacher'], parentTitle:'Teacher Portal', childTitle:'My documents and contracts'}, loadComponent: () => import('./contract-portal').then(m => m.ContractPortal) },
]}];
