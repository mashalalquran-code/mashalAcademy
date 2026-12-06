import {
  inject,
} from '@angular/core';

import {
  Router,
} from '@angular/router';

import type {
  CanActivateFn,
} from '@angular/router';

import {
  map,
} from 'rxjs';

import {
  PermissionService,
} from '../services/permission.service';

import {
  AcademyAuthService,
} from '../../services/academy-auth.service';


export const permissionGuard: CanActivateFn = (

  route,

  state,

) => {

  const permissions =
    inject(PermissionService);

  const auth =
    inject(AcademyAuthService);

  const router =
    inject(Router);


  // =====================================
  // AUTHENTICATION CHECK
  // =====================================

  if (!auth.isAuthenticated()) {

    return router.createUrlTree(

      ['/auth/login'],

      {

        queryParams: {

          returnUrl: state.url,

        },

      },

    );

  }


  // =====================================
  // ROUTE PERMISSION POLICY
  // =====================================

  const requiredPermissions =
    route.data['permissions'];

  const mode =
    route.data['permissionMode'] ?? 'all';


  // =====================================
  // DEFAULT DENY
  // =====================================

  if (

    !Array.isArray(requiredPermissions) ||

    !requiredPermissions.length ||

    requiredPermissions.some(

      permission =>

        typeof permission !== 'string' ||

        !permission.trim(),

    ) ||

    !['all', 'any'].includes(mode)

  ) {

    return router.createUrlTree(
      ['/access-denied'],
    );

  }


  // =====================================
  // FETCH CURRENT AUTHORIZATION
  // =====================================

  return permissions

    .refreshPermissions()

    .pipe(

      map(loaded => {

        if (!loaded) {

          return router.createUrlTree(

            auth.isAuthenticated()

              ? ['/access-denied']

              : ['/auth/login'],

          );

        }


        const allowed =

          mode === 'any'

            ? permissions.hasAnyPermission(

                requiredPermissions,

              )

            : permissions.hasAllPermissions(

                requiredPermissions,

              );


        return allowed

          ? true

          : router.createUrlTree(

              ['/access-denied'],

            );

      }),

    );

};