export interface AuthorizedRole {

  id: string;

  code: string;

  name: string;

  isSystem: boolean;

  assignedAt: string;

  expiresAt: string | null;

}


export interface AuthorizedPermission {

  id: string;

  code: string;

  name: string;

  module: string;

}


export interface AuthorizationContext {

  userId: string;

  roles: AuthorizedRole[];

  permissions: AuthorizedPermission[];

  permissionCodes: string[];

}


export interface AuthorizationResponse {

  success: boolean;

  data: AuthorizationContext;

}


export type PermissionMode =
  'all' | 'any';


export type AuthorizationState =
  'idle' |
  'loading' |
  'ready' |
  'error';