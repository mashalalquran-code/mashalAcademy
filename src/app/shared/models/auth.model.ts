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