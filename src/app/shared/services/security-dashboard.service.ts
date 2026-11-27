import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
  HttpParams,
} from '@angular/common/http';

import {
  environment,
} from '../../../environments/environment';

import type {
  SecurityOverviewResponse,
  AuditLogResponse,
  AuditFilters,
} from '../models/security-dashboard.model';

@Injectable({
  providedIn: 'root',
})
export class SecurityDashboardService {

  private readonly http =
    inject(HttpClient);

  private readonly api =
    `${environment.apiUrl}/admin/security`;

  getOverview(days: number = 7) {

    return this.http.get<SecurityOverviewResponse>(
      `${this.api}/overview`,
      {
        params: {
          days,
        },
      },
    );
  }

  getAuditLogs(filters: AuditFilters) {

    let params = new HttpParams()

      .set('page', filters.page)

      .set('limit', filters.limit);

    if (filters.search?.trim()) {

      params = params.set(
        'search',
        filters.search.trim(),
      );
    }

    if (filters.eventType) {

      params = params.set(
        'eventType',
        filters.eventType,
      );
    }

    if (filters.riskLevel) {

      params = params.set(
        'riskLevel',
        filters.riskLevel,
      );
    }

    if (filters.from) {
      params = params.set('from', filters.from);
    }

    if (filters.to) {
      params = params.set('to', filters.to);
    }

    return this.http.get<AuditLogResponse>(
      `${this.api}/audit-logs`,
      {
        params,
      },
    );
  }
}