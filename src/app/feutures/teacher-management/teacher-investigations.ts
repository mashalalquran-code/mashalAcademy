import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { concatMap, finalize } from 'rxjs';
import { InvestigationApiService, type TeacherNotice } from './investigation-api.service';
@Component({selector:'app-teacher-investigations',standalone:true,imports:[DatePipe,FormsModule,RouterLink],templateUrl:'./teacher-investigations.html',styleUrls:['./teacher-management.scss','./feedback.scss']})
export class TeacherInvestigations {
 private readonly api=inject(InvestigationApiService);private readonly destroy=inject(DestroyRef);
 readonly rows=signal<TeacherNotice[]>([]);readonly busy=signal(false);readonly error=signal('');readonly message=signal('');readonly offset=signal(0);readonly more=signal(false);readonly selected=signal<string|null>(null);response='';
 constructor(){this.load();}
 load(offset=0){if(this.busy())return;this.busy.set(true);this.error.set('');this.api.mine(offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>{this.rows.set(r.data);this.offset.set(r.offset);this.more.set(r.hasMore);},error:()=>{this.rows.set([]);this.more.set(false);this.error.set('Unable to load notices. Retry.');}});}
 choose(id:string){if(this.busy())return;this.selected.set(id);this.response='';}
 send(r:TeacherNotice){if(this.busy()||!r.canRespond||this.selected()!==r.id||!this.response.trim()||this.response.trim().length>10000)return;this.busy.set(true);this.error.set('');this.message.set('');this.api.respond(r.id,this.response.trim()).pipe(concatMap(()=>this.api.mine(this.offset())),takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:p=>{this.rows.set(p.data);this.offset.set(p.offset);this.more.set(p.hasMore);this.selected.set(null);this.response='';this.message.set('Your response was recorded.');},error:()=>{this.rows.set([]);this.more.set(false);this.selected.set(null);this.error.set('Response could not be confirmed. Refresh notices before attempting again.');}});}
}
