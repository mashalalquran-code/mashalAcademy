import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
  HttpParams,
  HttpErrorResponse,
} from '@angular/common/http';

import {
  Observable,
} from 'rxjs';

import {
  environment,
} from '../../../../environments/environment';

import type {
  StudentQuery,
  StudentListResponse,
  StudentProfileResponse,
} from '../models/student-management.model';

import type {
  UpdateStudentRequest,
  StudentUpdateResponse,
} from '../models/student-management.model';

import type {
  StudentLifecycleAction,
  StudentLifecycleRequest,
  StudentLifecycleResponse,
} from '../models/student-management.model';

@Injectable({
  providedIn: 'root',
})
export class StudentManagementService {
  // =====================================
// UPDATE STUDENT INFORMATION
// =====================================

updateStudent(

  studentId: string,

  payload: UpdateStudentRequest,

): Observable<StudentUpdateResponse> {

  return this.http.patch<StudentUpdateResponse>(

    `${this.api}/students/${encodeURIComponent(studentId)}`,

    payload,

  );

}

  private readonly http =
    inject(HttpClient);

  private readonly api =
    environment.apiUrl.replace(/\/+$/, '');


  // =====================================
  // GET ALL STUDENTS
  // =====================================

  getStudents(
    query: StudentQuery,
  ): Observable<StudentListResponse> {

    let params = new HttpParams()

      .set('page', query.page)

      .set('limit', query.limit)

      .set('sortBy', query.sortBy)

      .set('sortOrder', query.sortOrder);


    const filters = {

      search: query.search,

      status: query.status,

      gender: query.gender,

      accountType: query.accountType,

      isActive: query.isActive,

    };


    for (const [key, value] of Object.entries(filters)) {

      if (
        typeof value === 'string' &&
        value.trim()
      ) {

        params = params.set(
          key,
          value.trim(),
        );

      }

    }


    return this.http.get<StudentListResponse>(

      `${this.api}/students`,

      { params },

    );

  }


  // =====================================
  // GET STUDENT PROFILE
  // =====================================

  getStudent(
    studentId: string,
  ): Observable<StudentProfileResponse> {

    return this.http.get<StudentProfileResponse>(

      `${this.api}/students/${encodeURIComponent(studentId)}`,

    );

  }


  // =====================================
  // SHARED ERROR HANDLING
  // =====================================

  getErrorMessage(error: unknown): string {

    if (!(error instanceof HttpErrorResponse)) {

      return 'An unexpected error occurred.';

    }

    switch (error.status) {

      case 0:
        return 'Unable to connect to the server.';

      case 401:
        return 'Your session has expired. Please login again.';

      case 403:
        return 'You do not have permission to access this information.';

      case 404:
        return 'The requested student was not found.';

      case 429:
        return 'Too many requests. Please try again later.';

    }

    if (error.status >= 500) {

      return 'The server is temporarily unavailable.';

    }

    const message = error.error?.message;

    if (typeof message === 'string') {

      return message;

    }

    if (Array.isArray(message)) {

      return message

        .filter(item => typeof item === 'string')

        .join('. ')

        || 'The request could not be completed.';

    }

    return 'The request could not be completed.';

  }

  // =====================================
// STUDENT LIFECYCLE
// =====================================

changeStudentStatus(

  studentId: string,

  action: StudentLifecycleAction,

  payload: StudentLifecycleRequest,

): Observable<StudentLifecycleResponse> {

  return this.http.post<StudentLifecycleResponse>(

    `${this.api}/students/${encodeURIComponent(studentId)}/${action}`,

    payload,

  );

}


// =====================================
// SUSPEND STUDENT
// =====================================

suspendStudent(

  studentId: string,

  reason: string,

): Observable<StudentLifecycleResponse> {

  return this.changeStudentStatus(

    studentId,

    'suspend',

    { reason },

  );

}


// =====================================
// REACTIVATE STUDENT
// =====================================

reactivateStudent(

  studentId: string,

  reason: string,

): Observable<StudentLifecycleResponse> {

  return this.changeStudentStatus(

    studentId,

    'reactivate',

    { reason },

  );

}


// =====================================
// ARCHIVE STUDENT
// =====================================

archiveStudent(

  studentId: string,

  reason: string,

): Observable<StudentLifecycleResponse> {

  return this.changeStudentStatus(

    studentId,

    'archive',

    { reason },

  );

}

// =====================================
// RESTORE ARCHIVED STUDENT
// =====================================

restoreStudent(

  studentId: string,

  reason: string,

): Observable<StudentLifecycleResponse> {

  return this.changeStudentStatus(

    studentId,

    'restore',

    { reason },

  );

}

}