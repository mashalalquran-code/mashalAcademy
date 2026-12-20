import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
export type DisciplineAction = 'warning' | 'restrict_assignments' | 'restrict_teaching' | 'suspend' | 'terminate' | 'permanent_ban';
export const DISCIPLINE_ACTIONS: {code: DisciplineAction; label: string; effect: string}[] = [
 {code:'warning',label:'Formal warning',effect:'Records a warning; existing eligibility is unchanged.'},
 {code:'restrict_assignments',label:'Restrict new students',effect:'Blocks new assignments; existing teaching eligibility is unchanged.'},
 {code:'restrict_teaching',label:'Restrict teaching',effect:'Blocks teaching and new assignments; login remains available.'},
 {code:'suspend',label:'Suspend account',effect:'Disables login and revokes sessions; teaching is blocked.'},
 {code:'terminate',label:'Terminate employment',effect:'Disables login and teaching. Cannot be released here.'},
 {code:'permanent_ban',label:'Permanent ban',effect:'Disables account access permanently. Cannot be released here.'},
];
export interface TeacherDisciplineNotice {id:string;action:DisciplineAction;teacherNotice:string;createdAt:string;releasedAt:string|null;releaseNotice:string|null;}
export interface DisciplineRecord extends TeacherDisciplineNotice {teacherId:string;investigationId:string;reason:string;issuedBy:string;previousStatus:string|null;releasedBy:string|null;releaseReason:string|null;}
interface Reply<T>{success:boolean;data:T;}
@Injectable({providedIn:'root'})
export class DisciplineApiService {
 private readonly http=inject(HttpClient);
 private readonly base=environment.apiUrl.replace(/\/+$/, '')+'/teacher-discipline';
 history(id:string){return this.http.get<Reply<DisciplineRecord[]>>(this.base+'/office/teachers/'+encodeURIComponent(id)).pipe(timeout(30000),first());}
 mine(){return this.http.get<Reply<TeacherDisciplineNotice[]>>(this.base+'/me').pipe(timeout(30000),first());}
 issue(id:string,action:DisciplineAction,reason:string,teacherNotice:string){return this.http.post<Reply<{id:string;sessionsRevoked:number;eligibility:unknown}>>(this.base+'/office/investigations/'+encodeURIComponent(id)+'/issue',{action,reason,teacherNotice}).pipe(timeout(30000),first());}
 release(id:string,reason:string,teacherNotice:string){return this.http.post<Reply<{id:string;eligibility:unknown}>>(this.base+'/office/actions/'+encodeURIComponent(id)+'/release',{reason,teacherNotice}).pipe(timeout(30000),first());}
}
