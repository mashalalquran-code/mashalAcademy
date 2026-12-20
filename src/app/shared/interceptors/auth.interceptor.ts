
import { inject } from '@angular/core';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import type {
  HttpInterceptorFn,
} from '@angular/common/http';

import { Router } from '@angular/router';

import {
  catchError,
  switchMap,
  throwError,
} from 'rxjs';

import {
  AcademyAuthService,
} from '../services/academy-auth.service';

import {
  environment,
} from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn =
  (request, next) => {

    const authService =
      inject(AcademyAuthService);

    const router = inject(Router);

    const apiUrl =
      environment.apiUrl.replace(/\/+$/, '');

    const requestUrl =
      new URL(
        request.url,
        window.location.origin,
      );

    const apiBase =
      new URL(
        apiUrl,
        window.location.origin,
      );

    const apiPath =
      apiBase.pathname.replace(/\/+$/, '');

    const requestPath =
      requestUrl.pathname;

    // =====================================
    // CHECK ACADEMY API
    // =====================================

    const isAcademyApi =
      requestUrl.origin === apiBase.origin &&
      requestPath.startsWith(
        `${apiPath}/`,
      );

    if (!isAcademyApi) {

      return next(request);

    }

    // =====================================
    // PUBLIC ENDPOINTS
    // =====================================

    const publicEndpoints = [

      `${apiPath}/auth/browser/login`,

      `${apiPath}/auth/browser/refresh`,

      `${apiPath}/auth/login`,

      `${apiPath}/auth/refresh`,

      `${apiPath}/auth/forgot-password`,

      `${apiPath}/auth/reset-password`,

      `${apiPath}/auth/verify-email`,
      `${apiPath}/auth/teacher/activate`,

    ];

    if (
      publicEndpoints.includes(requestPath)
    ) {

      return next(request);

    }

    // =====================================
    // STEP 15 - NO AUTOMATIC REFRESH
    // =====================================

    const noRefreshEndpoints = [

      '/auth/browser/logout',

      '/auth/browser/logout-all',

      '/auth/browser/change-password',

    ];

    const skipAutomaticRefresh =
      noRefreshEndpoints.some(

        endpoint =>
          requestPath === `${apiPath}${endpoint}`,

      );

    // =====================================
    // STEP 16.1 - CAPTURE ORIGINAL SESSION
    // =====================================

    const originalSessionId =
      authService.sessionId();

    const token =
      authService.accessToken();

    // =====================================
    // ATTACH ACCESS TOKEN
    // =====================================

    const authorizedRequest = token

      ? request.clone({

          setHeaders: {

            Authorization:
              `Bearer ${token}`,

          },

        })

      : request;

    // =====================================
    // HANDLE HTTP REQUEST
    // =====================================

    return next(authorizedRequest).pipe(

      catchError((error: HttpErrorResponse) => {

        // Only handle unauthorized requests
        // that originally had an access token.

        if (
          error.status !== 401 ||
          !token
        ) {

          return throwError(() => error);

        }

        // =====================================
        // STEP 15 - SKIP AUTOMATIC REFRESH
        // =====================================

        if (skipAutomaticRefresh) {

          return throwError(() => error);

        }

        // =====================================
        // STEP 16.2 - CHECK ORIGINAL SESSION
        // =====================================

        if (
          !originalSessionId ||
          authService.sessionId() !==
            originalSessionId
        ) {

          return throwError(() => error);

        }

        const currentToken =
          authService.accessToken();

        // Another request may have refreshed
        // the token already.

        if (
          currentToken &&
          currentToken !== token
        ) {

          return next(

            request.clone({

              setHeaders: {

                Authorization:
                  `Bearer ${currentToken}`,

              },

            }),

          );

        }

        // Session may already have been cleared.

        if (!currentToken) {

          return throwError(() => error);

        }

        // =====================================
        // AUTOMATIC TOKEN REFRESH
        // =====================================

        return authService.refresh().pipe(

          catchError(
            (refreshError: HttpErrorResponse) => {

              // Do not clear a different session.

              if (
                authService.sessionId() ===
                  originalSessionId &&
                (
                  refreshError.status === 401 ||
                  refreshError.status === 403
                )
              ) {

                authService.clearSession();

                void router.navigate(

                  ['/auth/login'],

                  {
                    replaceUrl: true,
                  },

                );

              }

              return throwError(
                () => refreshError,
              );

            },
          ),

          // =====================================
          // STEP 16.3 - VERIFY SESSION AFTER REFRESH
          // =====================================

          switchMap(response => {

            if (
              response.sessionId !==
                originalSessionId ||

              authService.sessionId() !==
                originalSessionId
            ) {

              return throwError(

                () => new Error(
                  'Browser session has changed',
                ),

              );

            }

            // =====================================
            // RETRY ORIGINAL REQUEST
            // =====================================

            return next(

              request.clone({

                setHeaders: {

                  Authorization:
                    `Bearer ${response.accessToken}`,

                },

              }),

            );

          }),

        );

      }),

    );

  };
