export interface LookupItem {
  code: string;
  name: string;
}

export interface StudentRegistrationLookups {
  accountTypes: LookupItem[];
  genders: LookupItem[];
  studentStatuses: LookupItem[];
}

export interface RegistrationDefaults {
  accountType: string;
  studentStatus: string;
  preferredLanguage: string;
  timezone: string;
}

export interface StudentLookupsResponse {
  success: boolean;
  data: StudentRegistrationLookups;
  defaults: RegistrationDefaults;
}


// =====================================
// ACCOUNT INFORMATION
// =====================================

export interface StudentAccount {
  accountType: string;
  email: string;
  username: string;
  notes?: string;
}


// =====================================
// PERSONAL INFORMATION
// =====================================

export interface StudentPersonal {
  firstName: string;
  lastName?: string;
  fatherName?: string;
  gender: string;
  dateOfBirth?: string;
  phone?: string;
  preferredLanguage: string;
  timezone: string;
}


// =====================================
// EDUCATIONAL INFORMATION
// =====================================

export interface StudentEducation {
  educationLevel?: string;
  gradeOrClass?: string;
  schoolName?: string;
  interests?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyRelationship?: string;
  notes?: string;
}


// =====================================
// ADDRESS
// =====================================

export interface StudentAddress {
  kind: string;
  country: string;
  state?: string;
  city?: string;
  zipcode?: string;
  addressLine?: string;
}


// =====================================
// REGISTRATION REQUEST
// =====================================

export interface CreateStudentRequest {
  account: StudentAccount;
  personal: StudentPersonal;
  education?: StudentEducation;
  address?: StudentAddress;
}


// =====================================
// REGISTRATION RESPONSE
// =====================================

export interface RegisteredStudent {
  userId: string;
  accountId: string;
  registrationNumber: string;
  studentCode: string;
  accountType: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string | null;
  role: string;
  status: string;
  isActive: boolean;
  invitationStatus: string;
  createdBy: string;
  createdAt: string;
}

export interface CreateStudentResponse {
  success: boolean;
  message: string;
  data: RegisteredStudent;
}


// =====================================
// INVITATION RESPONSE
// =====================================

export interface StudentInvitationResponse {
  success: boolean;
  message: string;
  data: {
    studentId: string;
    invitationId: string;
    expiresAt: string;
    invitationStatus: string;
  };
}

export interface StudentInvitationStatus {
  id: string | null;
  studentId: string;
  studentStatus: string;
  isActive: boolean;
  createdAt: string | null;
  expiresAt: string | null;
  usedAt: string | null;
  revokedAt: string | null;
  status:
    | 'not-created'
    | 'pending'
    | 'expired'
    | 'revoked'
    | 'used';
}

export interface StudentInvitationStatusResponse {
  success: boolean;
  data: StudentInvitationStatus;
}