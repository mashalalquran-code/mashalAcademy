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
      new URL(request.url, window.location.origin);

    const apiBase =
      new URL(apiUrl, window.location.origin);

    // Only handle requests to our academy API.
    const isAcademyApi =
      requestUrl.origin === apiBase.origin &&
      requestUrl.pathname.startsWith(
        `${apiBase.pathname}/`,
      );

    if (!isAcademyApi) {
      return next(request);
    }

    const publicEndpoints = [
      `${apiBase.pathname}/auth/browser/login`,
      `${apiBase.pathname}/auth/browser/refresh`,
      `${apiBase.pathname}/auth/login`,
      `${apiBase.pathname}/auth/refresh`,
    ];

    if (
      publicEndpoints.includes(
        requestUrl.pathname,
      )
    ) {
      return next(request);
    }

    const token = authService.accessToken();

    const authorizedRequest = token
      ? request.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      : request;

    return next(authorizedRequest).pipe(

      catchError((error: HttpErrorResponse) => {

        if (
          error.status !== 401 ||
          !token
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

        if (!currentToken) {
          return throwError(() => error);
        }

        return authService.refresh().pipe(

          catchError(
            (refreshError: HttpErrorResponse) => {

              if (
                refreshError.status === 401 ||
                refreshError.status === 403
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

          switchMap(response => {

            const retryRequest =
              request.clone({
                setHeaders: {
                  Authorization:
                    `Bearer ${response.accessToken}`,
                },
              });

            return next(retryRequest);
          }),

        );

      }),

    );

  };