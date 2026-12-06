export type StudentSortBy =
  | 'createdAt'
  | 'firstName'
  | 'studentCode'
  | 'joinDate';

export type StudentSortOrder =
  | 'ASC'
  | 'DESC';

export type InvitationStatus =
  | 'not-created'
  | 'pending'
  | 'expired'
  | 'revoked'
  | 'used';


// =====================================
// QUERY PARAMETERS
// =====================================

export interface StudentQuery {

  page: number;
  limit: number;

  search?: string;
  status?: string;
  gender?: string;
  accountType?: string;

  isActive?: '' | 'true' | 'false';

  sortBy: StudentSortBy;
  sortOrder: StudentSortOrder;

}


// =====================================
// STUDENT LIST
// =====================================

export interface StudentListItem {

  userId: string;
  accountId: string;

  studentCode: string;
  registrationNumber: string;
  accountType: string;

  firstName: string;
  lastName: string | null;
  fatherName: string | null;

  email: string;
  username: string;
  phone: string | null;

  gender: string;
  genderName: string;

  profileImage: string | null;

  status: string;
  statusName: string;

  isActive: boolean;
  accountActive: boolean;
  emailVerified: boolean;

  invitationStatus: InvitationStatus;

  joinDate: string;
  createdAt: string;

}


// =====================================
// PAGINATION
// =====================================

export interface StudentPagination {

  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;

}


export interface StudentListResponse {

  success: boolean;

  data: StudentListItem[];

  pagination: StudentPagination;

}


// =====================================
// STUDENT ADDRESS
// =====================================

export interface StudentAddressDetails {

  id: string;
  kind: string;

  country: string;
  state: string | null;
  city: string | null;
  zipcode: string | null;
  addressLine: string | null;

  isPrimary: boolean;

}


// =====================================
// STUDENT PROFILE
// =====================================

export interface StudentProfileDetails {

  userId: string;
  accountId: string;

  studentCode: string;
  registrationNumber: string;
  accountType: string;

  accountName: string | null;
  accountNotes: string | null;

  firstName: string;
  lastName: string | null;
  fatherName: string | null;

  email: string;
  username: string;
  phone: string | null;

  gender: string;
  genderName: string;

  dateOfBirth: string | null;
  preferredLanguage: string;
  timezone: string;
  profileImage: string | null;

  educationLevel: string | null;
  gradeOrClass: string | null;
  schoolName: string | null;
  interests: string | null;

  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyRelationship: string | null;

  notes: string | null;

  status: string;
  statusName: string;

  isActive: boolean;
  accountActive: boolean;
  emailVerifiedAt: string | null;

  registrationSource: string;
  joinDate: string;

  createdBy: string | null;
  createdByUsername: string | null;

  createdAt: string;
  updatedAt: string;

  addresses: StudentAddressDetails[];

  invitationStatus: InvitationStatus;
  invitationExpiresAt: string | null;

}



export interface StudentProfileResponse {

  success: boolean;

  data: StudentProfileDetails;

}

// =====================================
// STUDENT UPDATE REQUEST
// =====================================

export interface UpdateStudentRequest {

  firstName?: string;

  lastName?: string | null;

  fatherName?: string | null;

  gender?: string;

  dateOfBirth?: string | null;

  phone?: string | null;

  preferredLanguage?: string;

  timezone?: string;

  educationLevel?: string | null;

  gradeOrClass?: string | null;

  schoolName?: string | null;

  interests?: string | null;

  emergencyContactName?: string | null;

  emergencyContactPhone?: string | null;

  emergencyRelationship?: string | null;

  notes?: string | null;

}


// =====================================
// STUDENT UPDATE RESPONSE
// =====================================

export interface StudentUpdateResponse {

  success: boolean;

  message: string;

  data: {

    userId: string;

    changedFields: string[];

  };

}

// =====================================
// STUDENT LIFECYCLE MODELS
// =====================================

export type StudentLifecycleAction =
   | 'suspend'
  | 'reactivate'
  | 'archive'
  | 'restore';


export interface StudentLifecycleRequest {

  reason: string;

}


export interface StudentLifecycleResponse {

  success: boolean;

  message: string;

  data: {

    userId: string;

    previousStatus: string;

    status: string;

    isActive: boolean;

    accountActive: boolean;

    revokedSessions: number;

    revokedInvitations: number;

  };

}