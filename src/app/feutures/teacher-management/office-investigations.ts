import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, concatMap } from 'rxjs';
import { PermissionService } from '../../shared/authorization/services/permission.service';
import { InvestigationApiService, CASE_STATUSES, type CaseRow, type CaseDetail, type Finding } from './investigation-api.service';
@Component({selector:'app-office-investigations',standalone:true,imports:[FormsModule,DatePipe,RouterLink],templateUrl:'./office-investigations.html',styleUrls:['./teacher-management.scss','./feedback.scss']})
export class OfficeInvestigations {
 private readonly api=inject(InvestigationApiService); private readonly destroy=inject(DestroyRef); private readonly permissions=inject(PermissionService); private readonly route=inject(ActivatedRoute);
 readonly rows=signal<CaseRow[]>([]); readonly selected=signal<CaseDetail|null>(null); readonly busy=signal(false); readonly error=signal(''); readonly message=signal(''); readonly offset=signal(0); readonly more=signal(false); readonly statuses=CASE_STATUSES;
 status=''; title=''; description=''; notice=''; responseDays=7; outcome:Finding|''=''; decisionNote=''; teacherSummary=''; confirmed=false;
 constructor(){const id=this.route.snapshot.queryParamMap.get('case'); if(id) this.open(id); else this.load();}
 canDiscipline(){return this.permissions.permissionCodes().includes('teachers.discipline.read');}
 canManage(){return this.permissions.permissionCodes().includes('teachers.investigations.manage')&&this.permissions.permissionCodes().includes('teachers.investigations.read');}
 load(offset=0){if(this.busy())return;this.busy.set(true);this.error.set('');this.api.office(this.status,offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>{this.rows.set(r.data);this.offset.set(r.offset);this.more.set(r.hasMore);},error:()=>{this.rows.set([]);this.more.set(false);this.error.set('Unable to load investigations. Retry.');}});}
 open(id:string){if(this.busy())return;this.selected.set(null);this.reset();this.busy.set(true);this.error.set('');this.api.detail(id).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>this.selected.set(r.data),error:()=>this.error.set('Unable to open investigation. Return to the queue and retry.')});}
 back(){if(this.busy())return;this.selected.set(null);this.reset();this.load(this.offset());}
 private reset(){this.title='';this.description='';this.notice='';this.responseDays=7;this.outcome='';this.decisionNote='';this.teacherSummary='';this.confirmed=false;}
 validText(s:string,max=10000){return !!s.trim()&&s.trim().length<=max;}
 reviewReady(d:CaseDetail){return !!d.investigation.respondedAt || (!!d.investigation.responseDueAt && Date.parse(d.investigation.responseDueAt)<=Date.now());}
 act(action:'start'|'evidence'|'request-response'|'review'|'close'){
 const d=this.selected();if(!d||this.busy()||!this.canManage())return; const i=d.investigation;let body:object={};
 if(action==='start'&&i.status!=='open')return;
 if(action==='evidence'){if(i.status!=='investigating'||!this.validText(this.title,200)||!this.validText(this.description)||d.evidence.length>=100)return;body={title:this.title.trim(),description:this.description.trim()};}
 if(action==='request-response'){if(i.status!=='investigating'||!this.validText(this.notice)||!Number.isInteger(this.responseDays)||this.responseDays<1||this.responseDays>30||!this.confirmed)return;body={notice:this.notice.trim(),responseDays:this.responseDays};}
 if(action==='review'&&(i.status!=='awaiting_response'||!this.reviewReady(d)))return;
 if(action==='close'){if(i.status!=='under_review'||!this.outcome||!this.validText(this.decisionNote)||!this.validText(this.teacherSummary)||!this.confirmed||(this.outcome==='substantiated'&&!d.evidence.length))return;body={outcome:this.outcome,decisionNote:this.decisionNote.trim(),teacherSummary:this.teacherSummary.trim()};}
 this.busy.set(true);this.error.set('');this.message.set('');this.api.action(i.id,action,body).pipe(concatMap(()=>this.api.detail(i.id)),takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>{this.selected.set(r.data);this.reset();this.message.set('Saved and refreshed.');},error:()=>{this.selected.set(null);this.reset();this.error.set('Operation could not be confirmed. Reload the case before repeating it.');}});
 }
}
