import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
} from '@angular/common/http';

import {
  Observable,
} from 'rxjs';

import {
  environment,
} from '../../../../environments/environment';

import type {
  StudentLookupsResponse,
  CreateStudentRequest,
  CreateStudentResponse,
  StudentInvitationResponse,
  StudentInvitationStatusResponse,
} from '../models/student-registration.model';


@Injectable({
  providedIn: 'root',
})
export class StudentRegistrationService {

  private readonly http =
    inject(HttpClient);

  private readonly api =
    environment.apiUrl.replace(/\/+$/, '');


  // =====================================
  // REGISTRATION LOOKUPS
  // =====================================

  getLookups(): Observable<StudentLookupsResponse> {

    return this.http.get<StudentLookupsResponse>(

      `${this.api}/lookups/student-registration`,

    );

  }


  // =====================================
  // CREATE STUDENT
  // =====================================

  createStudent(
    payload: CreateStudentRequest,
  ): Observable<CreateStudentResponse> {

    return this.http.post<CreateStudentResponse>(

      `${this.api}/students`,

      payload,

    );

  }


  // =====================================
  // SEND INVITATION
  // =====================================

  sendInvitation(
    studentId: string,
  ): Observable<StudentInvitationResponse> {

    return this.http.post<StudentInvitationResponse>(

      `${this.api}/students/${encodeURIComponent(studentId)}/invite`,

      {},

    );

  }


  // =====================================
  // GET INVITATION STATUS
  // =====================================

  getInvitationStatus(
    studentId: string,
  ): Observable<StudentInvitationStatusResponse> {

    return this.http.get<StudentInvitationStatusResponse>(

      `${this.api}/students/${encodeURIComponent(studentId)}/invitation-status`,

    );

  }

}