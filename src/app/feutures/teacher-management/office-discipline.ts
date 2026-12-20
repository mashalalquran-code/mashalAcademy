import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { concatMap, finalize, map } from 'rxjs';
import { PermissionService } from '../../shared/authorization/services/permission.service';
import { InvestigationApiService, type CaseRow, type CaseDetail } from './investigation-api.service';
import { DirectoryApiService, type TeacherRow } from './directory-api.service';
import { DisciplineApiService, DISCIPLINE_ACTIONS, type DisciplineAction, type DisciplineRecord } from './discipline-api.service';
@Component({selector:'app-office-discipline',standalone:true,imports:[FormsModule,DatePipe,RouterLink],templateUrl:'./office-discipline.html',styleUrls:['./teacher-management.scss','./feedback.scss']})
export class OfficeDiscipline {
 private readonly api=inject(DisciplineApiService); private readonly investigations=inject(InvestigationApiService); private readonly directory=inject(DirectoryApiService); private readonly route=inject(ActivatedRoute); private readonly destroy=inject(DestroyRef); private readonly permissions=inject(PermissionService);
 readonly actions=DISCIPLINE_ACTIONS; readonly cases=signal<CaseRow[]>([]); readonly teachers=signal<TeacherRow[]>([]); readonly history=signal<DisciplineRecord[]>([]); readonly selected=signal<CaseDetail|null>(null); readonly teacher=signal<TeacherRow|null>(null); readonly teacherId=signal(''); readonly teacherLabel=signal(''); readonly busy=signal(false); readonly loadingText=signal(''); readonly error=signal(''); readonly message=signal(''); readonly ready=signal(false); readonly offset=signal(0); readonly more=signal(false); readonly teacherOffset=signal(0); readonly teacherMore=signal(false); readonly releaseTarget=signal<DisciplineRecord|null>(null);
 search=''; action:DisciplineAction|''=''; reason=''; notice=''; confirmed=false;
 constructor(){const id=this.route.snapshot.queryParamMap.get('case'); const t=this.route.snapshot.queryParamMap.get('teacher'); if(id&&this.canInvestigate())this.openCase(id); else if(t&&this.canDirectory())this.openProfile(t); else if(this.canInvestigate())this.loadCases(); else if(this.canDirectory())this.searchTeachers();}
 has(code:string){return this.permissions.permissionCodes().includes(code);}
 canInvestigate(){return this.has('teachers.investigations.read');}
 canDirectory(){return this.has('teachers.read');}
 canManage(){return this.has('teachers.discipline.read')&&this.has('teachers.discipline.manage');}
 lifecycle(a:DisciplineAction){return ['suspend','terminate','permanent_ban'].includes(a);}
 label(a:DisciplineAction){return this.actions.find(x=>x.code===a)?.label??a;}
 effect(){return this.actions.find(x=>x.code===this.action)?.effect??'';}
 private start(text:string){this.busy.set(true);this.loadingText.set(text);this.error.set('');this.message.set('');}
 private finish(){this.busy.set(false);this.loadingText.set('');}
 private resetForm(){this.action='';this.reason='';this.notice='';this.confirmed=false;this.releaseTarget.set(null);}
 private clearSelection(){this.selected.set(null);this.teacher.set(null);this.teacherId.set('');this.teacherLabel.set('');this.history.set([]);this.ready.set(false);this.resetForm();}
 loadCases(offset=0){if(this.busy()||!this.canInvestigate())return;this.start('Loading closed investigations…');this.investigations.office('closed',offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.finish())).subscribe({next:r=>{this.cases.set(r.data);this.offset.set(r.offset);this.more.set(r.hasMore);},error:()=>{this.cases.set([]);this.more.set(false);this.error.set('Unable to load investigations.');}});}
 searchTeachers(offset=0){if(this.busy()||!this.canDirectory())return;this.start('Searching teachers…');this.directory.list(this.search.trim(),'','',offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.finish())).subscribe({next:r=>{this.teachers.set(r.data);this.teacherOffset.set(offset);this.teacherMore.set(r.hasMore);},error:()=>{this.teachers.set([]);this.teacherMore.set(false);this.error.set('Unable to load teachers.');}});}
 openCase(id:string){if(this.busy()||!this.canInvestigate())return;this.clearSelection();this.start('Loading investigation and history…');this.investigations.detail(id).pipe(concatMap(r=>this.api.history(r.data.investigation.teacherId).pipe(map(h=>({detail:r.data,history:h.data})))),takeUntilDestroyed(this.destroy),finalize(()=>this.finish())).subscribe({next:r=>{this.selected.set(r.detail);this.teacherId.set(r.detail.investigation.teacherId);this.teacherLabel.set(r.detail.investigation.teacherCode);this.history.set(r.history);this.ready.set(true);},error:()=>this.error.set('Unable to load case and disciplinary records. Reopen the case.')});}
 openProfile(id:string){if(this.busy()||!this.canDirectory())return;this.clearSelection();this.start('Loading teacher and disciplinary history…');this.directory.profile(id).pipe(concatMap(r=>this.api.history(id).pipe(map(h=>({teacher:r.data.teacher,history:h.data})))),takeUntilDestroyed(this.destroy),finalize(()=>this.finish())).subscribe({next:r=>{this.teacher.set(r.teacher);this.teacherId.set(id);this.teacherLabel.set([r.teacher.firstName,r.teacher.lastName,r.teacher.teacherCode].filter(Boolean).join(' · '));this.history.set(r.history);this.ready.set(true);},error:()=>this.error.set('Unable to load teacher records. Reopen the teacher.')});}
 refresh(){if(this.busy())return;const id=this.selected()?.investigation.id; if(id)this.openCase(id);else if(this.teacherId()&&this.canDirectory())this.openProfile(this.teacherId());}
 validText(s:string){return !!s.trim()&&s.trim().length<=10000&&!s.includes('\0');}
 canIssue(a:DisciplineAction){const d=this.selected()?.investigation;return this.ready()&&this.canManage()&&d?.status==='closed'&&d.outcome==='substantiated'&&(!this.lifecycle(a)||this.has('teachers.discipline.lifecycle'))&&!this.history().some(h=>(h.investigationId===d.id&&h.action===a)||(a!=='warning'&&h.action===a&&!h.releasedAt));}
 canRelease(r:DisciplineRecord){return this.ready()&&this.canManage()&&!r.releasedAt&&['restrict_assignments','restrict_teaching','suspend'].includes(r.action)&&(!this.lifecycle(r.action)||this.has('teachers.discipline.lifecycle'));}
 chooseRelease(r:DisciplineRecord){if(this.busy()||!this.canRelease(r))return;this.resetForm();this.releaseTarget.set(r);}
 cancel(){if(!this.busy())this.resetForm();}
 validForm(){return this.confirmed&&this.validText(this.reason)&&this.validText(this.notice);}
 save(){if(this.busy()||!this.validForm())return;const target=this.releaseTarget();const action=this.action;const caseId=this.selected()?.investigation.id;const teacherId=this.teacherId();if(!teacherId)return;
 if(target?!this.canRelease(target):(!action||!caseId||!this.canIssue(action)))return;
 const request=target?this.api.release(target.id,this.reason.trim(),this.notice.trim()).pipe(map(()=>null)):this.api.issue(caseId!,action as DisciplineAction,this.reason.trim(),this.notice.trim()).pipe(map(()=>null));
 this.start('Saving authorized decision…');this.ready.set(false);let committed=false;
 request.pipe(concatMap(()=>{committed=true;this.loadingText.set('Refreshing disciplinary history…');return this.api.history(teacherId);}),takeUntilDestroyed(this.destroy),finalize(()=>this.finish())).subscribe({next:r=>{this.history.set(r.data);this.resetForm();this.ready.set(true);this.message.set('Decision saved. History refreshed. Reopen teacher profile for current account status.');},error:()=>{this.resetForm();this.error.set(committed?'Decision saved but history could not refresh. Refresh records before another action.':'Decision not confirmed. Refresh records before retrying; the server may have saved it.');}});
 }
}
