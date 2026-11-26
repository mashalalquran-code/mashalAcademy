import {
  Injectable,
  inject,
  signal,
  computed,
} from '@angular/core';

import {
  HttpClient,
  HttpHeaders,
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
} from 'rxjs';

import {
  HttpErrorResponse,
} from '@angular/common/http';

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
} from '../models/auth.model';

@Injectable({
  providedIn: 'root',
})
export class AcademyAuthService {
  private readonly initializedState =
  signal(false);

readonly isInitialized =
  this.initializedState.asReadonly();

  private readonly http = inject(HttpClient);

  private readonly api =
    `${environment.apiUrl}/auth`;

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

  private readonly browserOptions = {
    withCredentials: true,

    headers: new HttpHeaders({
      'X-Academy-Client': 'angular',
    }),
  };

  login(
    credentials: LoginRequest,
  ): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.api}/browser/login`,
      credentials,
      this.browserOptions,
    ).pipe(
      tap(response =>
        this.applySession(response),
      ),
    );
  }

  refresh(): Observable<LoginResponse> {

  if (this.refreshRequest) {
    return this.refreshRequest;
  }

  this.refreshRequest =
    this.http.post<LoginResponse>(

      `${this.api}/browser/refresh`,

      {},

      this.browserOptions,

    ).pipe(

      timeout(10000),

      tap(response => {
        this.applySession(response);
      }),

      catchError(
        (error: HttpErrorResponse) => {

          if (
            error.status === 401 ||
            error.status === 403
          ) {
            this.clearSession();
          }

          return throwError(() => error);
        },
      ),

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

  getSessions(): Observable<SessionsResponse> {

    return this.http.get<SessionsResponse>(
      `${this.api}/sessions`,
      {
        headers: this.authHeaders(),
      },
    );
  }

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
        if (sessionId === this.sessionState()) {
          this.clearSession();
        }
      }),
    );
  }

  logout(): Observable<MessageResponse> {

    return this.http.post<MessageResponse>(
      `${this.api}/browser/logout`,
      {},
      {
        withCredentials: true,

        headers: this.authHeaders().set(
          'X-Academy-Client',
          'angular',
        ),
      },
    ).pipe(
      tap(() => this.clearSession()),
    );
  }
logoutAll(): Observable<MessageResponse> {

  return this.http.post<MessageResponse>(
    `${this.api}/browser/logout-all`,
    {},
    {
      withCredentials: true,

      headers: this.authHeaders().set(
        'X-Academy-Client',
        'angular',
      ),
    },
  ).pipe(
    tap(() => {
      this.clearSession();
    }),
  );
}
  clearSession(): void {

    this.tokenState.set(null);
    this.userState.set(null);
    this.sessionState.set(null);
  }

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

  private authHeaders(): HttpHeaders {

    const token = this.tokenState();

    return token
      ? new HttpHeaders({
          Authorization: `Bearer ${token}`,
        })
      : new HttpHeaders();
  }
  restoreSession(): Observable<boolean> {

  if (this.isInitialized()) {
    return of(this.isAuthenticated());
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