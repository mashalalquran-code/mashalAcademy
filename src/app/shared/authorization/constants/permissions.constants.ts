export const PERMISSIONS = {

  TEACHERS: {
    CREATE: 'teachers.create',
    INVITE: 'teachers.invite',
    CONTRACT_MANAGE: 'teachers.contracts.manage',
    READ: 'teachers.read',
    FEEDBACK_READ: 'teachers.feedback.read',
    FEEDBACK_MANAGE: 'teachers.feedback.manage',
    HEALTH_READ: 'teachers.health.read',
    HEALTH_MANAGE: 'teachers.health.manage',
    DISCIPLINE_READ: 'teachers.discipline.read',
    DISCIPLINE_LIFECYCLE: 'teachers.discipline.lifecycle',
    DISCIPLINE_MANAGE: 'teachers.discipline.manage',
    INVESTIGATIONS_READ: 'teachers.investigations.read',
    INVESTIGATIONS_MANAGE: 'teachers.investigations.manage',
  },

  // STUDENT MANAGEMENT

  STUDENTS: {

     CREATE: 'students.create',

  READ: 'students.read',

  UPDATE: 'students.update',

  INVITE: 'students.invite',

  ACTIVATE: 'students.activate',

  SUSPEND: 'students.suspend',

  ARCHIVE: 'students.archive',

  RESTORE: 'students.restore',


  },

  // ACCOUNT MANAGEMENT

  ACCOUNTS: {

    CREATE: 'accounts.create',

    READ: 'accounts.read',

    UPDATE: 'accounts.update',

  },

  // LOOKUPS

  LOOKUPS: {

    READ: 'lookups.read',

  },

  // ROLE MANAGEMENT

  ROLES: {

    READ: 'roles.read',

    CREATE: 'roles.create',

    UPDATE: 'roles.update',

    ASSIGN: 'roles.assign',

  },

  // PERMISSION MANAGEMENT

  PERMISSIONS: {

    READ: 'permissions.read',

    ASSIGN: 'permissions.assign',

  },

  // RBAC AUDIT

  RBAC: {

    AUDIT_READ: 'rbac.audit.read',

  },

} as const;


type PermissionGroups =
  typeof PERMISSIONS;


export type PermissionCode = {

  [Group in keyof PermissionGroups]:

    PermissionGroups[Group][
      keyof PermissionGroups[Group]
    ];

}[keyof PermissionGroups];