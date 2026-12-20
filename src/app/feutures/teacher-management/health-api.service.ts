import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
export interface HealthSettings { minorPoints:number; moderatePoints:number; seriousPoints:number; criticalPoints:number; healthyMin:number; warningMin:number; atRiskMin:number; }
export interface HealthPolicy extends HealthSettings { version:number; }
export interface PolicyHistory extends HealthPolicy { createdAt:string; createdBy:string|null; reason:string; }
export interface HealthRecord { score:number; level:'healthy'|'warning'|'at_risk'|'critical'; totalDeduction:number; confirmedCases:number; policyVersion:number; history:{severity:string;recordedAt:string;points:number}[]; historyTruncated:boolean; performanceMeasured:boolean; assessment:string; scoreType:string; }
interface Reply<T>{success:boolean;data:T;}
@Injectable({providedIn:'root'})
export class HealthApiService {
 private readonly http=inject(HttpClient);
 private readonly base=environment.apiUrl.replace(/\/+$/, '')+'/teacher-health';
 mine(){return this.http.get<Reply<HealthRecord>>(this.base+'/me').pipe(timeout(30000),first());}
 teacher(id:string){return this.http.get<Reply<HealthRecord>>(this.base+'/office/teachers/'+encodeURIComponent(id)).pipe(timeout(30000),first());}
 policy(){return this.http.get<Reply<HealthPolicy>>(this.base+'/office/policy').pipe(timeout(30000),first());}
 history(){return this.http.get<Reply<PolicyHistory[]>>(this.base+'/office/policy/history').pipe(timeout(30000),first());}
 publish(settings:HealthSettings,expectedVersion:number,reason:string){return this.http.post<Reply<HealthPolicy>>(this.base+'/office/policy',{...settings,expectedVersion,reason}).pipe(timeout(30000),first());}
}
