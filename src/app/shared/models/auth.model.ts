export type UserRole =
  | 'admin'
  | 'hr'
  | 'finance'
  | 'manager'
  | 'student'
  | 'teacher'
  | 'parent';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  isActive: boolean;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;

  accessToken: string;

  sessionId: string;
  sessionExpiresAt: string;

  tokenType: 'Bearer';
  expiresIn: number;

  user: AuthUser;
}

export interface ProfileResponse {
  success: boolean;
  user: AuthUser;
}
export interface ChangePasswordRequest {

  currentPassword: string;

  newPassword: string;

  confirmPassword: string;
}

export interface ChangePasswordResponse {

  success: boolean;

  message: string;

  passwordChangedAt: string;

  requiresLogin: boolean;
}

export interface UserSession {

  id: string;

  ipAddress: string | null;

  userAgent: string | null;

  browser: string;

  browserVersion: string | null;

  operatingSystem: string;

  deviceType:
    | 'Desktop'
    | 'Mobile'
    | 'Tablet'
    | 'API Client'
    | 'Unknown';

  deviceVendor: string | null;

  deviceModel: string | null;

  createdAt: string;

  lastUsedAt: string;

  expiresAt: string;

  isCurrent: boolean;

}

export interface SessionsResponse {
  success: boolean;
  total: number;
  sessions: UserSession[];
}

export interface MessageResponse {
  success: boolean;
  message: string;
}
export interface SecurityHistoryEvent {
  id: string;
  eventType: string;
  status: string;
  riskLevel: string;
  ipAddress: string | null;
  browser: string | null;
  operatingSystem: string | null;
  deviceType: string | null;
  createdAt: string;
}

export interface SecurityHistoryResponse {
  success: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  logs: SecurityHistoryEvent[];
}
export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordRecoveryResponse {
  success: boolean;
  message: string;
}
export interface EmailVerificationStatusResponse {
  success: boolean;
  email: string;
  isEmailVerified: boolean;
  emailVerifiedAt: string | null;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface VerifyEmailResponse {
  success: boolean;
  message: string;
  emailVerifiedAt: string;
}