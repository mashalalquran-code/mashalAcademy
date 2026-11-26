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

export const guestGuard: CanActivateFn =
  () => {

    const authService =
      inject(AcademyAuthService);

    const router = inject(Router);

    const user =
      authService.currentUser();

    if (
      !authService.isAuthenticated() ||
      !user
    ) {
      return true;
    }

    const dashboard =
      DASHBOARD_ROUTES[user.role];

    return router.parseUrl(
      dashboard ?? '/',
    );

  };