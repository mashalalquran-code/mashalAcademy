import { inject } from '@angular/core';

import {
  Router,
} from '@angular/router';

import type {
  CanActivateFn,
  CanActivateChildFn,
} from '@angular/router';

import {
  AcademyAuthService,
} from '../services/academy-auth.service';

export const authGuard: CanActivateFn =
  (route, state) => {

    const authService =
      inject(AcademyAuthService);

    const router = inject(Router);

    if (authService.isAuthenticated()) {
      return true;
    }

    return router.createUrlTree(
      ['/auth/login'],
    );

  };

export const authChildGuard: CanActivateChildFn =
  (route, state) =>
    authGuard(route, state);