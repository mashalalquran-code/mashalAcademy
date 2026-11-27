export interface SecuritySummary {

  totalAccounts: number;

  activeAccounts: number;

  activeSessions: number;

  revokedSessions: number;

  successfulLogins: number;

  failedLogins: number;

  highRiskEvents: number;

  successRate: number | null;
}

export interface LoginTrend {

  day: string;

  successful: number;

  failed: number;
}

export interface SecurityDistribution {

  name: string;

  count: number;
}

export interface SecurityEvent {

  id: string;

  userId?: string | null;

  identifier: string | null;

  role: string | null;

  eventType: string;

  status: string;

  riskLevel: string;

  ipAddress: string | null;

  browser: string | null;

  operatingSystem: string | null;

  deviceType: string | null;

  reason: string | null;

  createdAt: string;
}

export interface SecurityOverviewResponse {

  success: boolean;

  days: number;

  timezone: string;

  generatedAt: string;

  summary: SecuritySummary;

  loginTrends: LoginTrend[];

  devices: SecurityDistribution[];

  browsers: SecurityDistribution[];

  operatingSystems: SecurityDistribution[];

  recentEvents: SecurityEvent[];
}

export interface AuditLogResponse {

  success: boolean;

  page: number;

  limit: number;

  total: number;

  totalPages: number;

  logs: SecurityEvent[];
}

export interface AuditFilters {

  page: number;

  limit: number;

  search?: string;

  eventType?: string;

  riskLevel?: string;

  from?: string;

  to?: string;
}