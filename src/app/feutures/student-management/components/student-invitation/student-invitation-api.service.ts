import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';

export interface InvitationStatus {
  id: string | null;
  studentId: string;
  studentStatus: string;
  isActive: boolean;
  createdAt: string | null;
  expiresAt: string | null;
  usedAt: string | null;
  revokedAt: string | null;
  status: string;
  deliveryStatus: 'unknown' | 'sending' | 'sent' | 'failed' | null;
  deliveryAttemptedAt: string | null;
  deliveredAt: string | null;
  deliveryFailedAt: string | null;
  deliveryErrorCode: string | null;
  resendAvailableAt: string | null;
}

export interface InvitationSendResponse {
  success: boolean;
  message: string;
  data: {
    studentId: string;
    invitationId: string;
    expiresAt: string;
    invitationStatus: 'submitted';
    deliveryStatus?: 'sent';
  };
}

@Injectable({ providedIn: 'root' })
export class StudentInvitationApiService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  getStatus(studentId: string) {
    return this.http.get<{ success: boolean; data: InvitationStatus }>(
      `${this.api}/students/${encodeURIComponent(studentId)}/invitation-status`,
    );
  }

  send(studentId: string) {
    return this.http.post<InvitationSendResponse>(
      `${this.api}/students/${encodeURIComponent(studentId)}/invite`,
      {},
    );
  }
}
