import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
export type CaseStatus = 'open' | 'investigating' | 'awaiting_response' | 'under_review' | 'closed';
export type Finding = 'substantiated' | 'unsubstantiated' | 'inconclusive';
export const CASE_STATUSES: CaseStatus[] = ['open','investigating','awaiting_response','under_review','closed'];
export interface TeacherNotice { id:string; status:CaseStatus; teacherNotice:string; noticeAt:string; responseDueAt:string; teacherResponse:string|null; respondedAt:string|null; outcome:Finding|null; teacherSummary:string|null; closedAt:string|null; canRespond:boolean; }
export interface CaseRow { id:string; complaintId:string; status:CaseStatus; outcome:Finding|null; createdAt:string; responseDueAt:string|null; subject:string; severityCode:string; teacherCode:string; teacherName:string; }
export interface CaseDetail { investigation: Omit<CaseRow,'teacherName'> & Omit<TeacherNotice,'canRespond'> & {teacherId:string;openingReason:string; complaintDescription:string; categoryCode:string; decisionNote:string|null}; evidence:{id:string;title:string;description:string;recordedBy:string;createdAt:string}[]; history:{action:string;actorUserId:string;createdAt:string}[]; }
interface Page<T> {success:boolean;data:T[];hasMore:boolean;offset:number;}
interface Reply<T> {success:boolean;data:T;}
@Injectable({providedIn:'root'})
export class InvestigationApiService {
 private readonly http=inject(HttpClient);
 private readonly base=environment.apiUrl.replace(/\/+$/, '')+'/teacher-investigations';
 office(status:string,offset:number){return this.http.get<Page<CaseRow>>(this.base+'/office',{params:{status,offset,limit:20}}).pipe(timeout(30000),first());}
 mine(offset:number){return this.http.get<Page<TeacherNotice>>(this.base+'/me',{params:{offset,limit:20}}).pipe(timeout(30000),first());}
 detail(id:string){return this.http.get<Reply<CaseDetail>>(this.base+'/office/'+encodeURIComponent(id)).pipe(timeout(30000),first());}
 open(id:string,reason:string){return this.http.post<Reply<{id:string;status:CaseStatus}>>(this.base+'/office/complaints/'+encodeURIComponent(id)+'/open',{reason}).pipe(timeout(30000),first());}
 action(id:string,action:'start'|'evidence'|'request-response'|'review'|'close',body:object={}){return this.http.post<Reply<unknown>>(this.base+'/office/'+encodeURIComponent(id)+'/'+action,body).pipe(timeout(30000),first());}
 respond(id:string,response:string){return this.http.post<Reply<unknown>>(this.base+'/me/'+encodeURIComponent(id)+'/respond',{response}).pipe(timeout(30000),first());}
}
