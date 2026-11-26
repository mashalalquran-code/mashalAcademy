import { CommonModule } from '@angular/common';

import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed,
} from '@angular/core';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import {
  Router,
} from '@angular/router';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import {
  AcademyAuthService,
} from '../../../shared/services/academy-auth.service';

import type {
  UserSession,
} from '../../../shared/models/auth.model';

type DeviceFilter =
  | 'All'
  | UserSession['deviceType'];

type SecurityAction =
  | {
      type: 'revoke';
      session: UserSession;
    }
  | {
      type: 'logout-all';
    };

@Component({
  selector: 'app-security',

  standalone: true,

  imports: [
    CommonModule,
  ],

  templateUrl: './security.html',

  styleUrl: './security.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class Security implements OnInit {

  private readonly auth =
    inject(AcademyAuthService);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly currentUser =
    this.auth.currentUser;

  readonly sessions =
    signal<UserSession[]>([]);

  readonly isLoading =
    signal(false);

  readonly isProcessing =
    signal(false);

  readonly errorMessage =
    signal('');

  readonly successMessage =
    signal('');

  readonly searchQuery =
    signal('');

  readonly deviceFilter =
    signal<DeviceFilter>('All');

  readonly pendingAction =
    signal<SecurityAction | null>(null);

  readonly deviceTypes: DeviceFilter[] = [
    'All',
    'Desktop',
    'Mobile',
    'Tablet',
    'API Client',
    'Unknown',
  ];

  readonly totalSessions = computed(
    () => this.sessions().length,
  );

  readonly currentSession = computed(
    () => this.sessions().find(
      session => session.isCurrent,
    ) ?? null,
  );

  readonly otherSessions = computed(
    () => this.sessions().filter(
      session => !session.isCurrent,
    ).length,
  );

  readonly filteredSessions = computed(() => {

    const query =
      this.searchQuery().trim().toLowerCase();

    const filter = this.deviceFilter();

    return this.sessions()
      .filter(session => {

        const matchesDevice =
          filter === 'All' ||
          session.deviceType === filter;

        const searchableText = [
          session.browser,
          session.browserVersion,
          session.operatingSystem,
          session.ipAddress,
          session.deviceModel,
          session.deviceVendor,
          session.deviceType,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return (
          matchesDevice &&
          searchableText.includes(query)
        );
      })
      .sort(
        (a, b) =>
          Number(b.isCurrent) -
          Number(a.isCurrent),
      );
  });

  ngOnInit(): void {
    this.loadSessions();
  }

  loadSessions(): void {

    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.auth.getSessions().pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {
        this.isLoading.set(false);
      }),

    ).subscribe({

      next: response => {

        this.sessions.set(
          response.sessions,
        );
      },

      error: (error: HttpErrorResponse) => {

        this.handleError(error);
      },

    });
  }

  updateSearch(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    this.searchQuery.set(input.value);
  }

  updateDeviceFilter(event: Event): void {

    const select =
      event.target as HTMLSelectElement;

    const value = select.value as DeviceFilter;

    if (this.deviceTypes.includes(value)) {
      this.deviceFilter.set(value);
    }
  }

  clearFilters(): void {

    this.searchQuery.set('');
    this.deviceFilter.set('All');
  }

  askRevoke(session: UserSession): void {

    if (
      session.isCurrent ||
      this.isProcessing()
    ) {
      return;
    }

    this.errorMessage.set('');

    this.pendingAction.set({
      type: 'revoke',
      session,
    });
  }

  askLogoutAll(): void {

    if (this.isProcessing()) return;

    this.errorMessage.set('');

    this.pendingAction.set({
      type: 'logout-all',
    });
  }

  cancelAction(): void {

    if (this.isProcessing()) return;

    this.pendingAction.set(null);
  }

  confirmAction(): void {

    const action = this.pendingAction();

    if (
      !action ||
      this.isProcessing() ||
      this.isLoading()
    ) {
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.isProcessing.set(true);

    const request =
      action.type === 'logout-all'

        ? this.auth.logoutAll()

        : this.auth.revokeSession(
            action.session.id,
          );

    request.pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {
        this.isProcessing.set(false);
      }),

    ).subscribe({

      next: () => {

        this.pendingAction.set(null);

        if (action.type === 'logout-all') {

          this.sessions.set([]);

          localStorage.removeItem(
            'selectedItem',
          );

          void this.router.navigateByUrl(
            '/auth/login',
            {
              replaceUrl: true,
            },
          );

          return;
        }

        this.sessions.update(sessions =>
          sessions.filter(
            session =>
              session.id !== action.session.id,
          ),
        );

        this.successMessage.set(
          'Session successfully revoked.',
        );

        this.loadSessions();
      },

      error: (error: HttpErrorResponse) => {

        this.pendingAction.set(null);

        this.handleError(error);

        if (error.status === 404) {
          this.loadSessions();
        }
      },

    });
  }
formatIp(ip: string | null): string {

  if (!ip) {
    return 'Unknown';
  }

  if (ip === '::1' || ip === '127.0.0.1') {
    return '127.0.0.1 (Localhost)';
  }

  return ip;
}
  deviceIcon(type: string): string {

    switch (type) {

      case 'Desktop':
        return 'ri-computer-line';

      case 'Mobile':
        return 'ri-smartphone-line';

      case 'Tablet':
        return 'ri-tablet-line';

      case 'API Client':
        return 'ri-terminal-box-line';

      default:
        return 'ri-device-line';
    }
  }

  deviceName(session: UserSession): string {

    return [
      session.deviceModel ??
        session.operatingSystem,

      session.browser,
    ].join(' · ');
  }

  private handleError(
    error: HttpErrorResponse,
  ): void {

    switch (error.status) {

      case 0:
        this.errorMessage.set(
          'Unable to connect to the server.',
        );
        break;

      case 401:
        this.errorMessage.set(
          'Your session could not be verified. Please sign in again.',
        );
        break;

      case 403:
        this.errorMessage.set(
          'You are not authorized to perform this action.',
        );
        break;

      case 404:
        this.errorMessage.set(
          'This session is no longer available.',
        );
        break;

      case 429:
        this.errorMessage.set(
          'Too many requests. Please try again later.',
        );
        break;

      default:
        this.errorMessage.set(
          'The operation failed. Please try again.',
        );
    }
  }
}