import type { UserRole } from '../models/auth.model';

export const DASHBOARD_ROUTES: Record<
  UserRole,
  string
> = {
  admin: '/dashboards/admin',

  hr: '/dashboards/HR',

  finance: '/dashboards/finance',

  manager: '/dashboards/manager',

  student: '/dashboards/students',

  teacher: '/dashboards/teachers',

  parent: '/dashboards/parent',
};