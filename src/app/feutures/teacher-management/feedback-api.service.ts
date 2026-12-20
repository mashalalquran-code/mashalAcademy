import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

export type ComplaintStatus = 'submitted' | 'triaged' | 'under_review' | 'resolved' | 'dismissed';
export type Outcome = 'substantiated' | 'unsubstantiated' | 'inconclusive';
export interface TeacherOption { teacherCode: string; displayName: string; }
export interface Category { code: string; name: string; }
export interface ComplaintInput { teacherCode: string; categoryCode: string; subject: string; description: string; }
export interface Complaint { teacherName?: string; id: string; teacherCode: string; categoryCode: string; severityCode?: string; requiresUrgentReview?: boolean; subject: string; description?: string; status: ComplaintStatus; createdAt: string; updatedAt?: string; outcome?: Outcome | null; resolutionNote?: string | null; }
export interface ComplaintHistory { action: string; actorUserId: string; note: string | null; createdAt: string; }
export interface ComplaintDetail { complaint: Complaint; history: ComplaintHistory[]; }
export interface ComplaintPage { success: boolean; data: Complaint[]; hasMore: boolean; offset: number; }
interface Response<T> { success: boolean; data: T; }
export interface TransitionInput { status: ComplaintStatus; note: string; outcome?: Outcome; }
export const COMPLAINT_STATUSES: ComplaintStatus[] = ['submitted', 'triaged', 'under_review', 'resolved', 'dismissed'];
export const PAGE_SIZE = 20;

@Injectable({ providedIn: 'root' })
export class FeedbackApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl.replace(/\/+$/, '') + '/teacher-feedback';
  searchTeachers(search: string) { return this.http.get<Response<TeacherOption[]>>(this.base + '/teachers/search', {params:{search}}).pipe(timeout(30000), first()); }
  categories() { return this.http.get<Response<Category[]>>(this.base + '/categories').pipe(timeout(30000), first()); }
  submit(body: ComplaintInput) { return this.http.post<Response<{id: string; status: ComplaintStatus; createdAt: string}>>(this.base + '/complaints', body).pipe(timeout(30000), first()); }
  mine(status: string, offset: number) { return this.http.get<ComplaintPage>(this.base + '/complaints/me', {params: {status, offset, limit: PAGE_SIZE}}).pipe(timeout(30000), first()); }
  office(status: string, offset: number) { return this.http.get<ComplaintPage>(this.base + '/office/complaints', {params: {status, offset, limit: PAGE_SIZE}}).pipe(timeout(30000), first()); }
  detail(id: string) { return this.http.get<Response<ComplaintDetail>>(this.base + '/office/complaints/' + encodeURIComponent(id)).pipe(timeout(30000), first()); }
  transition(id: string, body: TransitionInput) { return this.http.post<Response<{id: string; status: ComplaintStatus}>>(this.base + '/office/complaints/' + encodeURIComponent(id) + '/transition', body).pipe(timeout(30000), first()); }
}
