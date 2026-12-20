import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
export interface Lookup { code: string; name: string; }
export interface TeacherRequest { account: { email: string; username: string; notes?: string }; personal: { firstName: string; lastName?: string; gender: string; phone?: string; dateOfBirth?: string; preferredLanguage: string; timezone: string }; employmentType: string; address?: { kind: string; country: string; state?: string; city?: string; addressLine?: string }; }
export interface RegisteredTeacher { userId: string; teacherCode: string; registrationNumber: string; firstName: string; lastName: string | null; email: string; username: string; status: string; isActive: boolean; employmentType: string; invitationStatus: string; }
export interface TeacherOnboardingRow { userId:string; teacherCode:string; status:string; firstName:string; lastName:string|null; email:string; loginEnabled:boolean; invitationId:string|null; expiresAt:string|null; usedAt:string|null; deliveryStatus:string; }
@Injectable({providedIn: 'root'})
export class TeacherApiService {
 private readonly http = inject(HttpClient);
 private readonly api = environment.apiUrl.replace(/\/+$/, '');
 genders() { return this.http.get<{success: boolean; data: Lookup[]}>(`${this.api}/lookups/genders`); }
 employmentTypes() { return this.http.get<{success: boolean; data: Lookup[]}>(`${this.api}/teachers/employment-types`); }
 create(payload: TeacherRequest) { return this.http.post<{success: boolean; message: string; data: RegisteredTeacher}>(`${this.api}/teachers`, payload); }
 onboarding(offset = 0) { return this.http.get<{success:boolean;data:TeacherOnboardingRow[];hasMore:boolean}>(`${this.api}/teachers/onboarding`,{params:{offset}}); }
 invite(id:string) { return this.http.post<{success:boolean;message:string}>(`${this.api}/teachers/${encodeURIComponent(id)}/invite`,{}); }
}
