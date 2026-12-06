import {
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';

import {
  HttpClient,
} from '@angular/common/http';

import {
  Observable,
  catchError,
  defer,
  finalize,
  map,
  of,
  shareReplay,
  timeout,
} from 'rxjs';

import {
  environment,
} from '../../../../environments/environment';

import {
  AcademyAuthService,
} from '../../services/academy-auth.service';

import type {
  AuthorizationContext,
  AuthorizationResponse,
  AuthorizationState,
} from '../models/authorization.model';


// =====================================
// INTERNAL TYPES
// =====================================

interface PermissionRequest {

  sessionId: string;

  userId: string;

  request: Observable<boolean>;

}

interface PermissionSnapshot {

  sessionId: string;

  context: AuthorizationContext;

}


// =====================================
// PERMISSION SERVICE
// =====================================

@Injectable({
  providedIn: 'root',
})
export class PermissionService {

  private readonly http =
    inject(HttpClient);

  private readonly auth =
    inject(AcademyAuthService);

  private readonly apiUrl =
    `${environment.apiUrl}/auth/permissions`;


  // =====================================
  // PRIVATE STATE
  // =====================================

  private readonly snapshotState =
    signal<PermissionSnapshot | null>(null);

  private readonly statusState =
    signal<AuthorizationState>('idle');

  private readonly errorState =
    signal<string | null>(null);

  private generation = 0;

  private activeRequest:
    PermissionRequest | null = null;


  // =====================================
  // CURRENT AUTHORIZATION CONTEXT
  // =====================================

  readonly context = computed(() => {

    const snapshot =
      this.snapshotState();

    const userId =
      this.auth.currentUser()?.id;

    const sessionId =
      this.auth.sessionId();

    if (

      !this.auth.isAuthenticated() ||

      !snapshot ||

      !userId ||

      !sessionId ||

      snapshot.sessionId !== sessionId ||

      snapshot.context.userId !== userId

    ) {

      return null;

    }

    return snapshot.context;

  });


  readonly status =
    this.statusState.asReadonly();

  readonly error =
    this.errorState.asReadonly();


  // =====================================
  // COMPUTED STATE
  // =====================================

  readonly userId = computed(() =>

    this.context()?.userId ?? null,

  );

  readonly roles = computed(() =>

    this.context()?.roles ?? [],

  );

  readonly permissions = computed(() =>

    this.context()?.permissions ?? [],

  );

  readonly permissionCodes = computed(() =>

    this.context()?.permissionCodes ?? [],

  );

  readonly roleCodes = computed(() =>

    this.roles().map(
      role => role.code,
    ),

  );

  private readonly permissionSet = computed(() =>

    new Set(this.permissionCodes()),

  );

  private readonly roleSet = computed(() =>

    new Set(this.roleCodes()),

  );

  readonly loading = computed(() =>

    this.status() === 'loading',

  );

  readonly ready = computed(() =>

    this.status() === 'ready' &&

    this.context() !== null,

  );

  readonly isAdmin = computed(() =>

    this.ready() &&

    this.roleSet().has('admin'),

  );


  // =====================================
  // LOAD USER PERMISSIONS
  // =====================================

  loadPermissions(): Observable<boolean> {

    return defer(() => {

      const sessionId =
        this.auth.sessionId();

      const userId =
        this.auth.currentUser()?.id;

      // No authenticated session.

      if (

        !this.auth.isAuthenticated() ||

        !sessionId ||

        !userId

      ) {

        this.clear();

        return of(false);

      }


      // Reuse an existing request for
      // the same authenticated session.

      if (

        this.activeRequest &&

        this.activeRequest.sessionId
          === sessionId &&

        this.activeRequest.userId
          === userId

      ) {

        return this.activeRequest.request;

      }


      // Invalidate previous requests.

      const generation =
        ++this.generation;

      this.snapshotState.set(null);

      this.errorState.set(null);

      this.statusState.set('loading');


      // Create shared HTTP request.

      const request = this.http

        .get<AuthorizationResponse>(
          this.apiUrl,
        )

        .pipe(

          timeout(15000),

          map(response => {

            // Reject outdated session responses.

            if (

              !this.isCurrentRequest(

                generation,

                sessionId,

                userId,

              )

            ) {

              return false;

            }


            // Validate response structure and
            // authenticated user identity.

            if (

              !this.isValidResponse(response) ||

              response.data.userId !== userId

            ) {

              this.snapshotState.set(null);

              this.statusState.set('error');

              this.errorState.set(
                'Invalid authorization response',
              );

              return false;

            }


            // Save authorization snapshot.

            this.snapshotState.set({

              sessionId,

              context: response.data,

            });

            this.statusState.set('ready');

            return true;

          }),


          // =================================
          // ERROR HANDLING
          // =================================

          catchError(() => {

            if (

              this.isCurrentRequest(

                generation,

                sessionId,

                userId,

              )

            ) {

              this.snapshotState.set(null);

              this.statusState.set('error');

              this.errorState.set(
                'Unable to load user permissions',
              );

            }

            return of(false);

          }),


          // =================================
          // REQUEST CLEANUP
          // =================================

          finalize(() => {

            if (
              generation === this.generation
            ) {

              this.activeRequest = null;

              if (
                this.statusState() === 'loading'
              ) {

                this.statusState.set('idle');

              }

            }

          }),


          // Share one request between
          // sidebar, initializer and guards.

          shareReplay({

            bufferSize: 1,

            refCount: true,

          }),

        );


      this.activeRequest = {

        sessionId,

        userId,

        request,

      };

      return request;

    });

  }


  // =====================================
  // ENSURE PERMISSIONS ARE AVAILABLE
  // =====================================

  ensurePermissions(): Observable<boolean> {

    return defer(() => {

      if (this.ready()) {

        return of(true);

      }

      return this.loadPermissions();

    });

  }


  // =====================================
  // REFRESH PERMISSIONS
  // =====================================

  refreshPermissions(): Observable<boolean> {

    return this.loadPermissions();

  }


  // =====================================
  // CHECK SINGLE PERMISSION
  // =====================================

  hasPermission(
    permission: string,
  ): boolean {

    if (

      !this.ready() ||

      typeof permission !== 'string' ||

      !permission.trim()

    ) {

      return false;

    }

    return this.permissionSet()
      .has(permission);

  }


  // =====================================
  // CHECK ALL PERMISSIONS
  // =====================================

  hasAllPermissions(

    permissions: readonly string[],

  ): boolean {

    if (

      !this.ready() ||

      !this.isValidCodes(permissions)

    ) {

      return false;

    }

    const granted =
      this.permissionSet();

    return permissions.every(

      permission => granted.has(permission),

    );

  }


  // =====================================
  // CHECK ANY PERMISSION
  // =====================================

  hasAnyPermission(

    permissions: readonly string[],

  ): boolean {

    if (

      !this.ready() ||

      !this.isValidCodes(permissions)

    ) {

      return false;

    }

    const granted =
      this.permissionSet();

    return permissions.some(

      permission => granted.has(permission),

    );

  }


  // =====================================
  // CHECK ROLE
  // =====================================

  hasRole(role: string): boolean {

    if (

      !this.ready() ||

      typeof role !== 'string' ||

      !role.trim()

    ) {

      return false;

    }

    return this.roleSet().has(role);

  }


  // =====================================
  // CHECK ANY ROLE
  // =====================================

  hasAnyRole(

    roles: readonly string[],

  ): boolean {

    if (

      !this.ready() ||

      !this.isValidCodes(roles)

    ) {

      return false;

    }

    const granted =
      this.roleSet();

    return roles.some(

      role => granted.has(role),

    );

  }


  // =====================================
  // CLEAR AUTHORIZATION
  // =====================================

  clear(): void {

    ++this.generation;

    this.activeRequest = null;

    this.snapshotState.set(null);

    this.errorState.set(null);

    this.statusState.set('idle');

  }


  // =====================================
  // VERIFY REQUEST SESSION
  // =====================================

  private isCurrentRequest(

    generation: number,

    sessionId: string,

    userId: string,

  ): boolean {

    return (

      generation === this.generation &&

      this.auth.isAuthenticated() &&

      this.auth.sessionId() === sessionId &&

      this.auth.currentUser()?.id === userId

    );

  }


  // =====================================
  // VALIDATE PERMISSION CODES
  // =====================================

  private isValidCodes(

    codes: readonly string[],

  ): boolean {

    return (

      Array.isArray(codes) &&

      codes.length > 0 &&

      codes.every(

        code =>

          typeof code === 'string' &&

          code.trim().length > 0,

      )

    );

  }


  // =====================================
  // VALIDATE BACKEND RESPONSE
  // =====================================

  private isValidResponse(

    response: AuthorizationResponse,

  ): boolean {

    return (

      response?.success === true &&

      typeof response.data?.userId
        === 'string' &&

      response.data.userId.length > 0 &&

      Array.isArray(response.data.roles) &&

      response.data.roles.every(

        role =>

          role !== null &&

          typeof role.code === 'string' &&

          role.code.trim().length > 0,

      ) &&

      Array.isArray(response.data.permissions) &&

      response.data.permissions.every(

        permission =>

          permission !== null &&

          typeof permission.code === 'string' &&

          permission.code.trim().length > 0,

      ) &&

      Array.isArray(response.data.permissionCodes) &&

      response.data.permissionCodes.every(

        code =>

          typeof code === 'string' &&

          code.trim().length > 0,

      )

    );

  }

}