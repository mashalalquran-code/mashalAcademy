import { MyClasses } from '../academic/personal/my-classes';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap, Subject, startWith, timeout } from 'rxjs';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
import { PermissionService } from '../../shared/authorization/services/permission.service';
import type { UserRole } from '../../shared/models/auth.model';
import { availableWorkspaceLinks, ROLE_NAMES } from '../../shared/constants/workspace-links';
import { DashboardApiService, type DashboardSummary, type StatusCount } from './dashboard-api.service';
import { ContractApiService, type Eligibility } from '../teacher-management/contract-api.service';
import { HealthApiService, type HealthRecord } from '../teacher-management/health-api.service';
import { HealthSummary } from '../teacher-management/health-summary';

type LoadResult<T> = { value:T|null; error:string };
interface Metric { label:string; value:string|number; detail:string; icon:string; tone?:string; path?:string; }
const labels:Record<UserRole,{title:string; subtitle:string; planned:string; plannedDetail:string}> = {
  admin:{title:'Academy overview',subtitle:'Monitor your academy, people and compliance from one place.',planned:'Academic operations',plannedDetail:'Attendance and finance are not connected yet.'},
  hr:{title:'People & compliance',subtitle:'Manage teacher onboarding, professional records and official cases.',planned:'Workforce planning',plannedDetail:'Attendance and payroll will appear when their modules are connected.'},
  manager:{title:'Operations overview',subtitle:'Track student registration and the operations you are authorized to manage.',planned:'Academic operations',plannedDetail:'Academic performance reports are not connected yet.'},
  finance:{title:'Finance workspace',subtitle:'Your secure finance workspace and available account services.',planned:'Financial operations',plannedDetail:'Billing, invoices, payments and payroll have not been implemented. No financial figures are displayed.'},
  student:{title:'My learning space',subtitle:'Access learning resources, manage your account and contact the academy.',planned:'My classes',plannedDetail:'Attendance and grades are not connected yet.'},
  teacher:{title:'Teaching workspace',subtitle:'Review your professional status, conduct and official notices.',planned:'My teaching schedule',plannedDetail:'Verified student ratings are not connected yet.'},
  parent:{title:'Family workspace',subtitle:'Your secure account and future family learning workspace.',planned:'My children',plannedDetail:'Parent-to-student enrollment links, child progress and family billing have not been implemented.'},
};
const iconClasses:Record<string,string>={dashboard:'ri-dashboard-line',users:'ri-team-line','user-plus':'ri-user-add-line',shield:'ri-shield-check-line',file:'ri-file-text-line',mail:'ri-mail-line',message:'ri-message-3-line',search:'ri-search-line',activity:'ri-pulse-line',book:'ri-book-open-line',key:'ri-key-2-line'};
const reasonText:Record<string,string>={ACCOUNT_NOT_READY:'Account prerequisites are incomplete.',LIFECYCLE_ACCESS_BLOCKED:'Account lifecycle blocks access.',TEACHING_AUTHORIZATION_REQUIRED:'HR teaching authorization is required.',TEACHING_RESTRICTED:'Teaching is restricted.',VALID_CONTRACT_REQUIRED:'A valid approved contract is required.',REQUIRED_DOCUMENTS_MISSING:'Required documents must be approved.',NEW_ASSIGNMENTS_RESTRICTED:'New student assignments are restricted.'};

@Component({selector:'app-workspace-dashboard',standalone:true,imports:[MyClasses,RouterLink,DatePipe,HealthSummary],templateUrl:'./workspace-dashboard.html',styleUrl:'./workspace-dashboard.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class WorkspaceDashboard {
  readonly auth=inject(AcademyAuthService);
  readonly permissions=inject(PermissionService);
  private readonly api=inject(DashboardApiService);
  private readonly contracts=inject(ContractApiService);
  private readonly healthApi=inject(HealthApiService);
  private readonly destroy=inject(DestroyRef);
  private readonly refreshes=new Subject<void>();
  readonly role=computed(()=>this.auth.role()??'student');
  readonly copy=computed(()=>labels[this.role()]);
  readonly roleName=computed(()=>ROLE_NAMES[this.role()]);
  readonly data=signal<DashboardSummary|null>(null);
  readonly eligibility=signal<Eligibility|null>(null);
  readonly health=signal<HealthRecord|null>(null);
  readonly error=signal('');
  readonly eligibilityError=signal('');
  readonly healthError=signal('');
  readonly loading=signal(true);
  readonly icons=iconClasses;
  readonly reasons=reasonText;
  readonly links=computed(()=>availableWorkspaceLinks(this.auth.role(),this.permissions.ready()?this.permissions.permissionCodes():[]).filter(x=>x.title!=='Overview'));
  readonly primaryLinks=computed(()=>this.links().filter(x=>x.section!=='Account'));
  readonly groups=computed(()=>{
    const groups=new Map<string,ReturnType<typeof availableWorkspaceLinks>>();
    for(const item of this.primaryLinks()){ const items=groups.get(item.section)??[];items.push(item);groups.set(item.section,items); }
    return [...groups].map(([title,items])=>({title,items}));
  });
  readonly metrics=computed<Metric[]>(()=>{
    const d=this.data(); if(!d)return [];
    const list:Metric[]=[];
    if(d.students)list.push({label:'Registered students',value:d.students.total,detail:`${d.students.active} active · ${d.students.pending} pending`,icon:'users',path:'/student-management/list'});
    if(d.teachers)list.push({label:'Registered teachers',value:d.teachers.total,detail:`${d.teachers.active} active status · ${d.teachers.pending} onboarding`,icon:'users',path:'/teacher-management/directory'});
    if(d.compliance)list.push({label:'Documents to review',value:d.compliance.pendingDocuments,detail:`${d.compliance.pendingContracts} contracts awaiting review`,icon:'file',path:'/teacher-management/contracts',tone:d.compliance.pendingDocuments||d.compliance.pendingContracts?'warning':'neutral'});
    if(d.complaints)list.push({label:'Open complaints',value:d.complaints.open,detail:`${d.complaints.urgent} urgent open cases`,icon:'message',path:'/teacher-management/complaints',tone:d.complaints.urgent?'danger':'neutral'});
    if(d.investigations)list.push({label:'Open investigations',value:d.investigations.open,detail:`${d.investigations.awaitingResponse} awaiting response`,icon:'search',path:'/teacher-management/investigations'});
    if(d.student){list.push({label:'Student status',value:this.format(d.student.status),detail:d.student.code,icon:'users'});if(d.student.complaints)list.push({label:'My open complaints',value:d.student.complaints.open,detail:`${d.student.complaints.total} submitted in total`,icon:'message',path:'/teacher-management/student-feedback'});}
    if(d.teacher){list.push({label:'Teacher status',value:this.format(d.teacher.status),detail:d.teacher.code,icon:'users'});if(d.teacher.responseRequired!==null)list.push({label:'Responses required',value:d.teacher.responseRequired,detail:'Official notices awaiting your reply',icon:'message',path:'/teacher-management/my-investigations',tone:d.teacher.responseRequired?'warning':'neutral'});}
    const e=this.eligibility();if(e&&d.account.role==='teacher'){list.push({label:'Teaching permission',value:e.canTeach?'Authorized':'Not authorized',detail:e.canReceiveNewStudents?'New assignments allowed':'New assignments unavailable',icon:'shield',tone:e.canTeach?'success':'warning',path:'/teacher-management/my-documents'});list.push({label:'Contract',value:e.contractReady?'Valid':'Required',detail:e.missingDocuments.length?`${e.missingDocuments.length} required documents missing`:'No required documents missing',icon:'file',tone:e.contractReady?'success':'warning',path:'/teacher-management/my-documents'});}
    list.push({label:'Email verification',value:d.account.emailVerified?'Verified':'Required',detail:d.account.emailVerified?'Email identity confirmed':'Verify to unlock restricted services',icon:'mail',tone:d.account.emailVerified?'success':'warning',path:'/account/security'});
    list.push({label:'Active sessions',value:d.account.activeSessions,detail:'Your current authenticated devices',icon:'shield',path:'/account/security'});
    return list;
  });
  readonly statusGroups=computed(()=>{const d=this.data();const groups:{title:string;rows:StatusCount[];total:number;path:string}[]=[];
    if(d?.students)groups.push({title:'Student lifecycle',rows:d.students.statuses,total:d.students.total,path:'/student-management/list'});
    if(d?.teachers)groups.push({title:'Teacher lifecycle',rows:d.teachers.statuses,total:d.teachers.total,path:'/teacher-management/directory'});
    if(d?.complaints)groups.push({title:'Complaint workflow',rows:d.complaints.statuses,total:d.complaints.statuses.reduce((a,r)=>a+r.count,0),path:'/teacher-management/complaints'});
    if(d?.investigations)groups.push({title:'Investigation workflow',rows:d.investigations.statuses,total:d.investigations.statuses.reduce((a,r)=>a+r.count,0),path:'/teacher-management/investigations'});
    return groups;
  });
  constructor(){
    // Rebind on identity or permission changes. Cancel stale requests and discard
    // all previous-account data before displaying a new authenticated workspace.
    effect(onCleanup=>{
      const session=this.auth.sessionId(); const user=this.auth.currentUser();
      const permissionKey=this.permissions.ready()?this.permissions.permissionCodes().join('|'):'';
      void permissionKey;
      untracked(()=>{this.data.set(null);this.eligibility.set(null);this.health.set(null);this.error.set('');this.eligibilityError.set('');this.healthError.set('');this.loading.set(!!session&&!!user);});
      if(!session||!user)return;
      const sub=untracked(()=>this.refreshes.pipe(startWith(void 0),switchMap(()=>{
        this.loading.set(true);this.data.set(null);this.eligibility.set(null);this.health.set(null);this.error.set('');this.eligibilityError.set('');this.healthError.set('');
        const summary=this.api.mine().pipe(map(r=>({value:r.data,error:''} as LoadResult<DashboardSummary>)),catchError(()=>of({value:null,error:'Unable to load dashboard information. Please retry.'})));
        const eligibility=user.role==='teacher'?this.contracts.myEligibility().pipe(timeout(30000),map(r=>({value:r.data,error:''} as LoadResult<Eligibility>)),catchError(()=>of({value:null,error:'Teaching status could not be loaded.'}))):of({value:null,error:''} as LoadResult<Eligibility>);
        const health=user.role==='teacher'?this.healthApi.mine().pipe(map(r=>({value:r.data,error:''} as LoadResult<HealthRecord>)),catchError(()=>of({value:null,error:'Conduct health could not be loaded.'}))):of({value:null,error:''} as LoadResult<HealthRecord>);
        return forkJoin({summary,eligibility,health});
      }),takeUntilDestroyed(this.destroy)).subscribe(result=>{
        if(session!==this.auth.sessionId()||user.id!==this.auth.currentUser()?.id)return;
        this.data.set(result.summary.value);this.error.set(result.summary.error);
        this.eligibility.set(result.eligibility.value);this.eligibilityError.set(result.eligibility.error);
        this.health.set(result.health.value);this.healthError.set(result.health.error);this.loading.set(false);
      }));
      onCleanup(()=>sub.unsubscribe());
    });
  }
  readonly lessonRefresh=signal(0);
  refresh(){if(!this.loading()){this.lessonRefresh.update(n=>n+1);this.refreshes.next();}}
  format(s:string){return s.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());}
  percent(count:number,total:number){return total>0?100*count/total:0;}
  hasLink(path:string){return this.links().some(x=>x.path===path);}
}
