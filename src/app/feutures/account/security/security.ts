import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router'; 
import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed,
} from '@angular/core';
import type {
  EmailVerificationStatusResponse,
} from '../../../shared/models/auth.model';
import type {
  SecurityHistoryEvent,
} from '../../../shared/models/auth.model';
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
    RouterLink
  ],

  templateUrl: './security.html',

  styleUrl: './security.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class Security implements OnInit {
  readonly emailStatus =
  signal<EmailVerificationStatusResponse | null>(null);

readonly emailStatusLoading = signal(false);

readonly emailSending = signal(false);

readonly emailError = signal('');

readonly emailMessage = signal('');
  readonly history =
  signal<SecurityHistoryEvent[]>([]);

readonly historyLoading = signal(false);

readonly historyError = signal('');

readonly historyPage = signal(1);

readonly historyTotalPages = signal(0);

readonly historyTotal = signal(0);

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

  this.loadSecurityHistory();

  this.loadEmailStatus();
}

loadEmailStatus(): void {

  if (this.emailStatusLoading()) return;

  this.emailStatusLoading.set(true);

  this.emailError.set('');

  this.auth.getEmailStatus()

    .pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.emailStatusLoading.set(false);

      }),

    ).subscribe({

      next: response => {

        this.emailStatus.set(response);

        if (response.isEmailVerified) {

          this.emailMessage.set('');

        }
      },

      error: () => {

        this.emailStatus.set(null);

        this.emailError.set(
          'Unable to load email verification status.',
        );
      },

    });
}
sendVerificationEmail(): void {

  if (
    this.emailSending() ||
    this.emailStatusLoading() ||
    !this.emailStatus() ||
    this.emailStatus()?.isEmailVerified
  ) {
    return;
  }

  this.emailSending.set(true);

  this.emailError.set('');

  this.emailMessage.set('');

  this.auth.sendVerificationEmail()

    .pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.emailSending.set(false);

      }),

    ).subscribe({

      next: response => {

        this.emailMessage.set(
          response.message,
        );

        this.loadEmailStatus();
      },

      error: (error: HttpErrorResponse) => {

        switch (error.status) {

          case 429:

            this.emailError.set(
              'Too many requests. Please try again later.',
            );

            break;

          case 503:

            this.emailError.set(
              'Email service is unavailable. Please try again later.',
            );

            break;

          case 401:

            this.emailError.set(
              'Your session is no longer valid.',
            );

            break;

          default:

            this.emailError.set(
              'Unable to send verification email.',
            );
        }
      },

    });
}
refreshEmailVerification(): void {

  this.loadEmailStatus();

  this.loadSecurityHistory();
}
loadSecurityHistory(): void {

  if (this.historyLoading()) return;

  this.historyLoading.set(true);
  this.historyError.set('');

  this.auth.getLoginHistory(
    this.historyPage(),
    10,
  ).pipe(

    takeUntilDestroyed(this.destroyRef),

    finalize(() => {
      this.historyLoading.set(false);
    }),

  ).subscribe({

    next: response => {

      this.history.set(response.logs);

      this.historyPage.set(response.page);

      this.historyTotal.set(response.total);

      this.historyTotalPages.set(
        response.totalPages,
      );
    },

    error: () => {

      this.history.set([]);

      this.historyError.set(
        'Unable to load security history.',
      );
    },

  });

}
changeHistoryPage(page: number): void {

  if (
    this.historyLoading() ||
    page < 1 ||
    page > this.historyTotalPages()
  ) {
    return;
  }

  this.historyPage.set(page);

  this.loadSecurityHistory();
}
eventTitle(event: string): string {

  const titles: Record<string, string> = {
    
    LOGIN_SUCCESS: 'Successful Login',

    LOGIN_FAILED: 'Failed Login Attempt',

    LOGOUT: 'Signed Out',

    LOGOUT_ALL: 'Signed Out From All Devices',

    SESSION_REVOKED: 'Session Revoked',

    REFRESH_TOKEN_REUSED: 'Refresh Token Reuse',

    PASSWORD_CHANGED: 'Password Change',

    PASSWORD_RESET_REQUESTED: 'Password Reset Requested',

    PASSWORD_RESET_COMPLETED: 'Password Reset Completed',

    EMAIL_VERIFIED: 'Email Verified',

    MFA_ENABLED: 'Two-Factor Authentication Enabled',

    MFA_DISABLED: 'Two-Factor Authentication Disabled',

    SUSPICIOUS_LOGIN: 'Suspicious Login Detected',
  };

  return titles[event] ??
    event.replaceAll('_', ' ');
}
eventIcon(event: string): string {

  switch (event) {

    case 'LOGIN_SUCCESS':
      return 'ri-login-circle-line';

    case 'LOGIN_FAILED':
      return 'ri-shield-cross-line';

    case 'PASSWORD_CHANGED':
    case 'PASSWORD_RESET_REQUESTED':
    case 'PASSWORD_RESET_COMPLETED':
      return 'ri-lock-password-line';

    case 'EMAIL_VERIFIED':
      return 'ri-mail-check-line';

    case 'MFA_ENABLED':
    case 'MFA_DISABLED':
      return 'ri-fingerprint-line';

    case 'LOGOUT':
    case 'LOGOUT_ALL':
      return 'ri-logout-box-r-line';

    case 'SESSION_REVOKED':
      return 'ri-device-line';

    case 'REFRESH_TOKEN_REUSED':
    case 'SUSPICIOUS_LOGIN':
      return 'ri-alarm-warning-line';

    default:
      return 'ri-shield-check-line';
  }
}
eventColor(event: SecurityHistoryEvent): string {

  if (
    event.riskLevel === 'HIGH' ||
    event.riskLevel === 'CRITICAL'
  ) {
    return 'history-danger';
  }

  if (event.status === 'FAILURE') {
    return 'history-danger';
  }

  if (
    event.status === 'PENDING' ||
    event.status === 'DETECTED' ||
    event.riskLevel === 'MEDIUM'
  ) {
    return 'history-warning';
  }

  if (event.status === 'SUCCESS') {
    return 'history-success';
  }

  return 'history-neutral';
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