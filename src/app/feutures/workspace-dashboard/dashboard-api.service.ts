import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { UserRole } from '../../shared/models/auth.model';
export interface StatusCount { status:string; count:number; }
export interface StatusGroup { total:number; active:number; pending:number; statuses:StatusCount[]; }
export interface DashboardSummary {
  generatedAt:string;
  account:{role:UserRole;username:string;displayName:string;emailVerified:boolean;isActive:boolean;activeSessions:number};
  students?:StatusGroup;
  teachers?:StatusGroup;
  compliance?:{pendingDocuments:number;pendingContracts:number};
  complaints?:{open:number;urgent:number;statuses:StatusCount[]};
  investigations?:{open:number;awaitingResponse:number;statuses:StatusCount[]};
  student?:{code:string;status:string;complaints:{total:number;open:number}|null}|null;
  teacher?:{code:string;status:string;responseRequired:number|null}|null;
}
@Injectable({providedIn:'root'})
export class DashboardApiService {
  private readonly http=inject(HttpClient);
  mine(){return this.http.get<{success:boolean;data:DashboardSummary}>(environment.apiUrl.replace(/\/+$/,'')+'/dashboard/me').pipe(timeout(30000),first());}
}
