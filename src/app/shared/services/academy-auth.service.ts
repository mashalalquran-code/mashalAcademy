
import {
  Injectable,
  DestroyRef,
  inject,
  signal,
  computed,
} from '@angular/core';

import {
  Router,
} from '@angular/router';

import {
  HttpClient,
  HttpHeaders,
  HttpErrorResponse,
} from '@angular/common/http';

import {
  Observable,
  tap,
  map,
  finalize,
  shareReplay,
  catchError,
  of,
  throwError,
  timeout,
  defer,
  from,
  firstValueFrom,
} from 'rxjs';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  AuthSyncService,
} from './auth-sync.service';

import type {
  AuthSyncMessage,
} from './auth-sync.service';

import {
  environment,
} from '../../../environments/environment';

import type {
  AuthUser,
  LoginRequest,
  LoginResponse,
  ProfileResponse,
  MessageResponse,
  SessionsResponse,
  SecurityHistoryResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  PasswordRecoveryResponse,
  EmailVerificationStatusResponse,
  VerifyEmailRequest,
  VerifyEmailResponse,
} from '../models/auth.model';

@Injectable({
  providedIn: 'root',
})
export class AcademyAuthService {

  // =====================================
  // INITIALIZATION STATE
  // =====================================

  private readonly authSync =
  inject(AuthSyncService);

private readonly router =
  inject(Router);

private readonly destroyRef =
  inject(DestroyRef);

private authGeneration = 0;

  private readonly initializedState =
    signal(false);

  readonly isInitialized =
    this.initializedState.asReadonly();

  private readonly http =
    inject(HttpClient);

  private readonly api =
    `${environment.apiUrl}/auth`;

  // =====================================
  // AUTHENTICATION STATE
  // =====================================

  private readonly tokenState =
    signal<string | null>(null);

  private readonly userState =
    signal<AuthUser | null>(null);

  private readonly sessionState =
    signal<string | null>(null);

 private refreshRequest:
  Observable<LoginResponse> | null = null;

  readonly accessToken =
    this.tokenState.asReadonly();

  readonly currentUser =
    this.userState.asReadonly();

  readonly sessionId =
    this.sessionState.asReadonly();

  readonly isAuthenticated = computed(
    () =>
      !!this.tokenState() &&
      !!this.userState(),
  );

  readonly role = computed(
    () => this.userState()?.role ?? null,
  );
constructor() {

  this.authSync.events$

    .pipe(
      takeUntilDestroyed(this.destroyRef),
    )

    .subscribe(message => {

      this.handleAuthSync(message);

    });
}
private handleAuthSync(
  message: AuthSyncMessage,
): void {

  const currentSessionId =
    this.sessionId();

  if (message.type === 'LOGIN') {

    if (
      currentSessionId &&
      currentSessionId === message.sessionId
    ) {
      return;
    }

    this.clearSession();

    // Require a reload before using the new
    // shared browser session.
    void this.router.navigateByUrl(
      '/auth/login',
      { replaceUrl: true },
    );

    return;
  }

  if (
    !currentSessionId ||
    !message.sessionId ||
    currentSessionId !== message.sessionId
  ) {
    return;
  }

  switch (message.type) {

    case 'LOGOUT':
    case 'LOGOUT_ALL':
    case 'PASSWORD_CHANGED':
    case 'SESSION_REVOKED':
    case 'SESSION_EXPIRED':

      this.clearSession();

      void this.router.navigateByUrl(
        '/auth/login',
        {
          replaceUrl: true,
        },
      );

      break;
  }
}
  // =====================================
  // BROWSER OPTIONS
  // =====================================

  private readonly browserOptions = {

    withCredentials: true,

    headers: new HttpHeaders({
      'X-Academy-Client': 'angular',
    }),

  };

  // =====================================
  // LOGIN
  // =====================================

 login(
  data: LoginRequest,
): Observable<LoginResponse> {

  return defer(() =>

    from(

      this.authSync.withAuthLock(
        async () => {

          const response =
            await firstValueFrom(

              this.http.post<LoginResponse>(

                `${this.api}/browser/login`,

                data,

                this.browserOptions,

              ),

            );

          this.authGeneration++;

          this.applySession(response);

          this.authSync.publish(
            'LOGIN',
            response.sessionId,
          );

          return response;
        },
      ),

    ),

  );
}
private endBrowserSession<T>(

  endpoint: string,

  event:
    'LOGOUT' |
    'LOGOUT_ALL' |
    'PASSWORD_CHANGED',

  body: object = {},

): Observable<T> {

  const sessionId =
    this.sessionId();

  const generation =
    this.authGeneration;

  return defer(() =>

    from(

      this.authSync.withAuthLock(
        async () => {

          if (
            generation !== this.authGeneration ||
            sessionId !== this.sessionId() ||
            !sessionId
          ) {

            throw new Error(
              'Authentication state has changed',
            );
          }

          const response =
            await firstValueFrom(

              this.http.post<T>(

                `${this.api}${endpoint}`,

                body,

                {
                  withCredentials: true,

                  headers:
                    this.authHeaders().set(
                      'X-Academy-Client',
                      'angular',
                    ),
                },

              ),

            );

          if (
            generation === this.authGeneration &&
            sessionId === this.sessionId()
          ) {

            this.clearSession();

          }

          this.authSync.publish(
            event,
            sessionId,
          );

          return response;
        },
      ),

    ),

  );
}
  // =====================================
  // REFRESH TOKEN
  // =====================================

  refresh(): Observable<LoginResponse> {

  if (this.refreshRequest) {

    return this.refreshRequest;
  }

  const generation =
    this.authGeneration;

  const expectedSessionId =
    this.sessionId();

  this.refreshRequest = defer(() =>

    from(

      this.authSync.withAuthLock(
        async () => {

          if (
            generation !== this.authGeneration
          ) {

            throw new Error(
              'Authentication state has changed',
            );
          }

          const response =
            await firstValueFrom(

              this.http.post<LoginResponse>(

                `${this.api}/browser/refresh`,

                {},

                this.browserOptions,

              ),

            );

          if (
            generation !== this.authGeneration
          ) {

            throw new Error(
              'Authentication state has changed',
            );
          }

          if (
            expectedSessionId &&
            response.sessionId !== expectedSessionId
          ) {

            this.clearSession();

            throw new Error(
              'Browser session has changed',
            );
          }

          this.applySession(response);

          return response;
        },
      ),

    ),

  ).pipe(

    catchError((error: unknown) => {

      if (
        generation === this.authGeneration &&
        error instanceof HttpErrorResponse &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {

        const sessionId =
          this.sessionId();

        this.clearSession();

        if (sessionId) {

          this.authSync.publish(
            'SESSION_EXPIRED',
            sessionId,
          );
        }
      }

      return throwError(() => error);
    }),

    finalize(() => {

      this.refreshRequest = null;

    }),

    shareReplay({

      bufferSize: 1,

      refCount: false,

    }),

  );

  return this.refreshRequest;
}

  // =====================================
  // GET PROFILE
  // =====================================

  getProfile(): Observable<AuthUser> {

    return this.http.get<ProfileResponse>(

      `${this.api}/me`,

      {
        headers: this.authHeaders(),
      },

    ).pipe(

      map(response => response.user),

      tap(user =>

        this.userState.set(user),

      ),

    );

  }

  // =====================================
  // GET ACTIVE SESSIONS
  // =====================================

  getSessions(): Observable<SessionsResponse> {

    return this.http.get<SessionsResponse>(

      `${this.api}/sessions`,

      {
        headers: this.authHeaders(),
      },

    );

  }

  // =====================================
  // REVOKE SESSION
  // =====================================

 revokeSession(
  sessionId: string,
): Observable<MessageResponse> {

  return this.http.delete<MessageResponse>(

    `${this.api}/sessions/${sessionId}`,

    {
      headers: this.authHeaders(),
    },

  ).pipe(

    tap(() => {

      if (
        this.sessionId() === sessionId
      ) {

        this.clearSession();

      }

      this.authSync.publish(
        'SESSION_REVOKED',
        sessionId,
      );

    }),

  );
}

  // =====================================
  // LOGOUT
  // =====================================

 logout(): Observable<MessageResponse> {

  return this.endBrowserSession<MessageResponse>(

    '/browser/logout',

    'LOGOUT',

  );
}

  // =====================================
  // LOGOUT ALL DEVICES
  // =====================================

 logoutAll(): Observable<MessageResponse> {

  return this.endBrowserSession<MessageResponse>(

    '/browser/logout-all',

    'LOGOUT_ALL',

  );
}

  // =====================================
  // GET LOGIN HISTORY
  // =====================================

  getLoginHistory(
    page: number = 1,
    limit: number = 10,
  ): Observable<SecurityHistoryResponse> {

    return this.http.get<SecurityHistoryResponse>(

      `${this.api}/login-history`,

      {
        params: {
          page,
          limit,
        },

        headers: this.authHeaders(),
      },

    );

  }

  // =====================================
  // CLEAR SESSION
  // =====================================

  clearSession(): void {

  this.authGeneration++;

  this.tokenState.set(null);

  this.userState.set(null);

  this.sessionState.set(null);
}

  // =====================================
  // CHANGE PASSWORD
  // =====================================

changePassword(
  data: ChangePasswordRequest,
): Observable<ChangePasswordResponse> {

  return this.endBrowserSession<ChangePasswordResponse>(

    '/browser/change-password',

    'PASSWORD_CHANGED',

    data,

  );
}

  // =====================================
  // FORGOT PASSWORD
  // =====================================

  forgotPassword(
    data: ForgotPasswordRequest,
  ): Observable<PasswordRecoveryResponse> {

    return this.http.post<PasswordRecoveryResponse>(

      `${this.api}/forgot-password`,

      data,

    );

  }

  // =====================================
  // RESET PASSWORD
  // =====================================

  resetPassword(
    data: ResetPasswordRequest,
  ): Observable<PasswordRecoveryResponse> {

    return this.http.post<PasswordRecoveryResponse>(

      `${this.api}/reset-password`,

      data,

    );

  }

  // =====================================
  // EMAIL VERIFICATION STATUS
  // =====================================

  getEmailStatus():
    Observable<EmailVerificationStatusResponse> {

    return this.http.get<EmailVerificationStatusResponse>(

      `${this.api}/email-status`,

      {
        headers: this.authHeaders(),
      },

    );

  }

  // =====================================
  // SEND VERIFICATION EMAIL
  // =====================================

  sendVerificationEmail():
    Observable<MessageResponse> {

    return this.http.post<MessageResponse>(

      `${this.api}/send-verification-email`,

      {},

      {
        headers: this.authHeaders(),
      },

    );

  }

  // =====================================
  // VERIFY EMAIL
  // =====================================

  verifyEmail(
    data: VerifyEmailRequest,
  ): Observable<VerifyEmailResponse> {

    return this.http.post<VerifyEmailResponse>(

      `${this.api}/verify-email`,

      data,

    );

  }

  // =====================================
  // APPLY AUTHENTICATION SESSION
  // =====================================

  private applySession(
    response: LoginResponse,
  ): void {

    this.tokenState.set(
      response.accessToken,
    );

    this.userState.set(
      response.user,
    );

    this.sessionState.set(
      response.sessionId,
    );

  }

  // =====================================
  // AUTHORIZATION HEADERS
  // =====================================

  private authHeaders(): HttpHeaders {

    const token = this.tokenState();

    return token

      ? new HttpHeaders({
          Authorization: `Bearer ${token}`,
        })

      : new HttpHeaders();

  }

  // =====================================
  // RESTORE SESSION
  // =====================================

  restoreSession(): Observable<boolean> {

    if (this.isInitialized()) {

      return of(
        this.isAuthenticated(),
      );

    }

    return this.refresh().pipe(

      map(() => true),

      catchError(
        (error: HttpErrorResponse) => {

          if (
            error.status !== 401 &&
            error.status !== 403
          ) {

            console.warn(
              'Session restoration unavailable.',
            );

          }

          this.clearSession();

          return of(false);

        },
      ),

      finalize(() => {

        this.initializedState.set(true);

      }),

    );

  }

}
