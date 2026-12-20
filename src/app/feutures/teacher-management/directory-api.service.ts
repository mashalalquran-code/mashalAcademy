import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
export interface TeacherRow {userId:string;teacherCode:string;firstName:string;lastName:string|null;email:string;username:string;status:string;statusName:string;employmentName:string;loginEnabled:boolean;emailVerified:boolean;createdAt:string;}
export interface HistoryRow {id:string;status?:string;documentType?:string;version?:number;reviewNote?:string;action?:string;createdAt:string;startDate?:string;endDate?:string;}
export interface TeacherProfile {teacher:TeacherRow;documents:HistoryRow[];contracts:HistoryRow[];audit:HistoryRow[];}
interface Lookup {code:string;name:string;}
@Injectable({providedIn:'root'}) export class DirectoryApiService {
 private http=inject(HttpClient);private base=environment.apiUrl.replace(/\/+$/,'')+'/teacher-directory';
 list(search='',status='',employment='',offset=0,selector=false){return this.http.get<{success:boolean;data:TeacherRow[];hasMore:boolean}>(this.base+(selector?'/selector':''),{params:{search,status,employment,offset,limit:20}}).pipe(timeout(30000),first());}
 lookups(){return this.http.get<{data:{statuses:Lookup[];employment:Lookup[]}}>(this.base+'/lookups').pipe(timeout(30000),first());}
 profile(id:string){return this.http.get<{data:TeacherProfile}>(this.base+'/'+encodeURIComponent(id)).pipe(timeout(30000),first());}
}
