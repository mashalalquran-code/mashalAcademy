import { inject } from '@angular/core';

import { Router } from '@angular/router';

import type {
  CanActivateFn,
} from '@angular/router';

import {
  AcademyAuthService,
} from '../services/academy-auth.service';

import {
  DASHBOARD_ROUTES,
} from '../constants/dashboard-routes';

import type {
  UserRole,
} from '../models/auth.model';

export const roleGuard: CanActivateFn =
  (route) => {

    const authService =
      inject(AcademyAuthService);

    const router = inject(Router);

    const user =
      authService.currentUser();

    if (!user) {
      return router.createUrlTree(
        ['/auth/login'],
      );
    }

    const allowedRoles =
      route.data['roles'] as
        UserRole[] | undefined;

    if (
      allowedRoles?.includes(user.role)
    ) {
      return true;
    }

    const dashboard =
      DASHBOARD_ROUTES[user.role];

    if (!dashboard) {
      return router.createUrlTree(['/']);
    }

    return router.parseUrl(dashboard);

  };