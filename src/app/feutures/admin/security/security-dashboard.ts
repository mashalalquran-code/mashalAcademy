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
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  NgApexchartsModule,
} from 'ng-apexcharts';

import type {
  ApexAxisChartSeries,
  ApexNonAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexStroke,
  ApexDataLabels,
  ApexLegend,
  ApexPlotOptions,
} from 'ng-apexcharts';

import {
  finalize,
} from 'rxjs';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import {
  SecurityDashboardService,
} from '../../../shared/services/security-dashboard.service';

import type {
  SecurityOverviewResponse,
  SecurityEvent,
  SecurityDistribution,
} from '../../../shared/models/security-dashboard.model';

@Component({

  selector: 'app-security-dashboard',

  standalone: true,

  imports: [
    CommonModule,
    NgApexchartsModule,
  ],

  templateUrl: './security-dashboard.html',

  styleUrl: './security-dashboard.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class SecurityDashboard implements OnInit {

  private readonly securityService =
    inject(SecurityDashboardService);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly overview =
    signal<SecurityOverviewResponse | null>(null);

  readonly isLoading = signal(false);

  readonly logsLoading = signal(false);

  readonly errorMessage = signal('');

  readonly logsError = signal('');

  readonly days = signal(7);

  readonly logs = signal<SecurityEvent[]>([]);

  readonly page = signal(1);

  readonly limit = signal(10);

  readonly totalLogs = signal(0);

  readonly totalPages = signal(0);

  readonly search = signal('');

  readonly eventFilter = signal('');

  readonly riskFilter = signal('');

  readonly selectedEvent =
    signal<SecurityEvent | null>(null);

  readonly summary = computed(
    () => this.overview()?.summary ?? null,
  );

  readonly statCards = computed(() => {

    const s = this.summary();

    return [

      {
        title: 'Total Accounts',
        value: s?.totalAccounts ?? null,
        icon: 'ri-group-line',
        color: 'purple',
        note: s
          ? `${s.activeAccounts} active accounts`
          : 'Registered accounts',
      },

      {
        title: 'Active Sessions',
        value: s?.activeSessions ?? null,
        icon: 'ri-device-line',
        color: 'blue',
        note: 'Currently valid sessions',
      },

      {
        title: 'Successful Logins',
        value: s?.successfulLogins ?? null,
        icon: 'ri-login-circle-line',
        color: 'green',
        note: 'Selected reporting period',
      },

      {
        title: 'Failed Login Attempts',
        value: s?.failedLogins ?? null,
        icon: 'ri-shield-cross-line',
        color: 'red',
        note: 'Selected reporting period',
      },

      {
        title: 'High Risk Events',
        value: s?.highRiskEvents ?? null,
        icon: 'ri-error-warning-line',
        color: 'orange',
        note: 'High and critical risk',
      },

      {
        title: 'Revoked Sessions',
        value: s?.revokedSessions ?? null,
        icon: 'ri-logout-box-r-line',
        color: 'slate',
        note: 'Selected reporting period',
      },

    ];
  });

  // Login chart configuration.

  readonly loginSeries =
    computed<ApexAxisChartSeries>(() => [

      {
        name: 'Successful Logins',

        data:
          this.overview()?.loginTrends.map(
            item => item.successful,
          ) ?? [],
      },

      {
        name: 'Failed Attempts',

        data:
          this.overview()?.loginTrends.map(
            item => item.failed,
          ) ?? [],
      },

    ]);

  readonly loginXAxis =
    computed<ApexXAxis>(() => ({

      categories:
        this.overview()?.loginTrends.map(
          item => item.day,
        ) ?? [],

      tickAmount: 7,

      labels: {
        rotate: -35,
      },
    }));

  readonly loginChart: ApexChart = {

    type: 'area',

    height: 320,

    toolbar: {
      show: false,
    },

    zoom: {
      enabled: false,
    },

    fontFamily: 'inherit',
  };

  readonly loginStroke: ApexStroke = {

    curve: 'smooth',

    width: 2.5,
  };

  readonly chartDataLabels: ApexDataLabels = {
    enabled: false,
  };

  readonly chartLegend: ApexLegend = {
    position: 'bottom',
  };

  readonly loginColors = [
    '#10b981',
    '#ef4444',
  ];

  // Device distribution chart.

  readonly deviceSeries =
    computed<ApexNonAxisChartSeries>(() =>
      this.overview()?.devices.map(
        item => item.count,
      ) ?? [],
    );

  readonly deviceLabels = computed(() =>
    this.overview()?.devices.map(
      item => item.name,
    ) ?? [],
  );

  readonly deviceChart: ApexChart = {

    type: 'donut',

    height: 290,

    fontFamily: 'inherit',
  };

  readonly deviceColors = [
    '#6366f1',
    '#10b981',
    '#3b82f6',
    '#f59e0b',
    '#64748b',
  ];

  readonly donutOptions: ApexPlotOptions = {

    pie: {

      donut: {

        size: '72%',

        labels: {

          show: true,

          total: {

            show: true,

            label: 'Sessions',
          },
        },
      },
    },
  };

  readonly browserStats = computed(
    () => this.overview()?.browsers ?? [],
  );

  readonly osStats = computed(
    () => this.overview()?.operatingSystems ?? [],
  );

  readonly eventTypes = [
    'LOGIN_SUCCESS',
    'LOGIN_FAILED',
    'LOGOUT',
    'LOGOUT_ALL',
    'SESSION_REVOKED',
    'REFRESH_TOKEN_REUSED',
    'ACCESS_DENIED',
    'SUSPICIOUS_LOGIN',
    'PASSWORD_CHANGED',
    'PASSWORD_RESET_REQUESTED',
    'PASSWORD_RESET_COMPLETED',
    'EMAIL_VERIFIED',
    'MFA_ENABLED',
    'MFA_DISABLED',
  ];

  readonly riskLevels = [
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL',
  ];

  ngOnInit(): void {

    this.loadOverview();

    this.loadLogs();
  }

  loadOverview(): void {

    if (this.isLoading()) return;

    this.isLoading.set(true);

    this.errorMessage.set('');

    this.securityService
      .getOverview(this.days())
      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() =>
          this.isLoading.set(false),
        ),

      ).subscribe({

        next: response => {

          this.overview.set(response);
        },

        error: (error: HttpErrorResponse) => {

          this.overview.set(null);

          this.errorMessage.set(
            this.getErrorMessage(error),
          );
        },

      });
  }

  loadLogs(): void {

    if (this.logsLoading()) return;

    this.logsLoading.set(true);

    this.logsError.set('');

    this.securityService.getAuditLogs({

      page: this.page(),

      limit: this.limit(),

      search: this.search(),

      eventType: this.eventFilter(),

      riskLevel: this.riskFilter(),

    }).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() =>
        this.logsLoading.set(false),
      ),

    ).subscribe({

      next: response => {

        this.logs.set(response.logs);

        this.totalLogs.set(response.total);

        this.totalPages.set(
          response.totalPages,
        );
      },

      error: (error: HttpErrorResponse) => {

        this.logs.set([]);

        this.totalLogs.set(0);

        this.totalPages.set(0);

        this.logsError.set(
          this.getErrorMessage(error),
        );
      },

    });
  }

  changePeriod(days: number): void {

    if (this.isLoading()) return;

    this.days.set(days);

    this.loadOverview();
  }

  refreshDashboard(): void {

    this.loadOverview();

    this.loadLogs();
  }

  updateSearch(event: Event): void {

    this.search.set(
      (event.target as HTMLInputElement).value,
    );
  }

  updateEventFilter(event: Event): void {

    this.eventFilter.set(
      (event.target as HTMLSelectElement).value,
    );
  }

  updateRiskFilter(event: Event): void {

    this.riskFilter.set(
      (event.target as HTMLSelectElement).value,
    );
  }

  applyFilters(): void {

    if (this.logsLoading()) return;

    this.page.set(1);

    this.loadLogs();
  }

  resetFilters(): void {

    if (this.logsLoading()) return;

    this.search.set('');

    this.eventFilter.set('');

    this.riskFilter.set('');

    this.page.set(1);

    this.loadLogs();
  }

  changePage(page: number): void {

    if (
      page < 1 ||
      page > this.totalPages() ||
      this.logsLoading()
    ) {
      return;
    }

    this.page.set(page);

    this.loadLogs();
  }

  percentage(
    item: SecurityDistribution,
    items: SecurityDistribution[],
  ): number {

    const total = items.reduce(
      (sum, current) =>
        sum + current.count,
      0,
    );

    return total > 0
      ? Math.round(item.count / total * 100)
      : 0;
  }

  eventName(event: string): string {

    return event

      .replaceAll('_', ' ')

      .toLowerCase()

      .replace(
        /\b\w/g,
        char => char.toUpperCase(),
      );
  }

  riskClass(risk: string): string {

    switch (risk) {

      case 'LOW':
        return 'risk-low';

      case 'MEDIUM':
        return 'risk-medium';

      case 'HIGH':
        return 'risk-high';

      case 'CRITICAL':
        return 'risk-critical';

      default:
        return '';
    }
  }

  openEvent(event: SecurityEvent): void {

    this.selectedEvent.set(event);
  }

  closeEvent(): void {

    this.selectedEvent.set(null);
  }

  private getErrorMessage(
    error: HttpErrorResponse,
  ): string {

    if (error.status === 403) {
      return 'You do not have permission to view security reports.';
    }

    if (error.status === 401) {
      return 'Your session could not be verified.';
    }

    if (error.status === 0) {
      return 'Unable to connect to the server.';
    }

    return 'Unable to load security information. Please try again.';
  }
}