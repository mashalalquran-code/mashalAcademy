import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { Observable, finalize, forkJoin, concatMap, EMPTY } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
import { DirectoryApiService, TeacherRow } from './directory-api.service';
import { ContractApiService, Template, ReviewData, Eligibility } from './contract-api.service';
@Component({selector:'app-contract-office',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./contract-office.html',styleUrls:['./teacher-management.scss','./contracts.scss']})
export class ContractOffice {
 private api=inject(ContractApiService); private destroy=inject(DestroyRef); private auth=inject(AcademyAuthService);
 templates=signal<Template[]>([]); data=signal<ReviewData|null>(null); eligibility=signal<Eligibility|null>(null); busy=signal(false); error=signal(''); message=signal(''); stale=signal(false);
 reviewAction=signal<{kind:'documents'|'contracts';id:string;decision:'approved'|'rejected'}|null>(null);
 teacherId=''; code=''; title=''; body=''; templateId=''; startDate=''; endDate=''; note='';
 private directory=inject(DirectoryApiService); private route=inject(ActivatedRoute);
 teacherSearch=''; teacherOptions=signal<TeacherRow[]>([]); selectorBusy=signal(false); selectorError=signal(''); selectorOffset=signal(0); selectorMore=signal(false);
 constructor(){this.teacherId=this.route.snapshot.queryParamMap.get('teacher')||'';this.loadTemplates();this.searchTeachers(0);}
 searchTeachers(offset=0){if(this.selectorBusy()||this.busy()&&offset!==0)return;this.selectorBusy.set(true);this.selectorError.set('');this.directory.list(this.teacherSearch,'','',offset,true).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.selectorBusy.set(false))).subscribe({next:r=>{this.teacherOptions.set(r.data);this.selectorMore.set(r.hasMore);this.selectorOffset.set(offset);},error:()=>{this.teacherOptions.set([]);this.selectorMore.set(false);this.selectorError.set('Unable to search teachers.');}});}
 selectTeacher(id:string){if(this.busy())return;this.teacherId=id;this.data.set(null);this.eligibility.set(null);this.stale.set(false);this.loadTeacher();}
 private run<T>(request:Observable<T>,next:(value:T)=>void){if(this.busy())return;const session=this.auth.sessionId();this.busy.set(true);this.error.set('');this.message.set('');request.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.reviewAction.set(null);this.busy.set(false);})).subscribe({next:v=>{if(session===this.auth.sessionId()){next(v);}},error:e=>{if(session===this.auth.sessionId()){const m=e?.error?.message;if(this.message())this.stale.set(true);this.error.set(this.message() ? 'Change saved, but the refresh failed. Use Load teacher or Refresh again.' : Array.isArray(m)?m.join(' · '):typeof m==='string'?m:'Request failed. Check permissions and backend logs.');}}});}
 loadTemplates(){this.run(this.api.templates(),r=>this.templates.set(r.data));}
 private refreshTeacher(id:string){return forkJoin({record:this.api.reviewData(id),eligibility:this.api.eligibility(id)});}
 private applyTeacher(r:{record:{data:ReviewData};eligibility:{data:Eligibility}}){this.data.set(r.record.data);this.eligibility.set(r.eligibility.data);this.stale.set(false);}
 private afterSave<T,R>(request:Observable<T>,refresh:()=>Observable<R>,message:string){const session=this.auth.sessionId();return request.pipe(concatMap(()=>{if(session!==this.auth.sessionId())return EMPTY;this.message.set(message);return refresh();}));}
 create(){this.run(this.afterSave(this.api.createTemplate({code:this.code.trim(),title:this.title.trim(),body:this.body}),()=>this.api.templates(),'Template saved.'),r=>this.templates.set(r.data));}
 loadTeacher(){if(this.busy())return;const id=this.teacherId.trim();if(!id)return;this.data.set(null);this.eligibility.set(null);this.run(this.refreshTeacher(id),r=>this.applyTeacher(r));}
 private updateTeacher(request:Observable<unknown>,id:string,message:string){this.run(this.afterSave(request,()=>{this.stale.set(true);return this.refreshTeacher(id);},message),r=>this.applyTeacher(r));}
 issue(){const id=this.data()?.teacher.userId;if(!id||this.busy()||this.stale())return;this.updateTeacher(this.api.issue(id,{templateId:this.templateId,startDate:this.startDate,...(this.endDate?{endDate:this.endDate}:{})}),id,'Contract issued.');}
 review(kind:'documents'|'contracts',id:string,decision:'approved'|'rejected'){const teacherId=this.data()?.teacher.userId;if(!teacherId||this.busy()||this.stale())return;if(decision==='rejected'&&!this.note.trim()){this.error.set('A rejection reason is required.');return;}if(!confirm(`Confirm ${decision} after reviewing the record?`))return;this.reviewAction.set({kind,id,decision});this.updateTeacher(this.api.review(kind,id,decision,this.note.trim()),teacherId,`Record ${decision}.`);this.note='';}
 download(kind:'documents'|'contracts',id:string){this.run(this.api.download(kind,id),blob=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=kind==='documents'?'teacher-document.pdf':'signed-contract.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
 activate(){const id=this.data()?.teacher.userId;if(!id||this.busy()||this.stale()||!this.eligibility()?.canActivate||!confirm('Authorize teaching for this teacher?'))return;this.updateTeacher(this.api.activate(id),id,'Teaching authorized.');}
}
