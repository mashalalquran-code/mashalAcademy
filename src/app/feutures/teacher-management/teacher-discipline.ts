import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { DisciplineApiService, DISCIPLINE_ACTIONS, type TeacherDisciplineNotice, type DisciplineAction } from './discipline-api.service';
@Component({selector:'app-teacher-discipline',standalone:true,imports:[DatePipe,RouterLink],templateUrl:'./teacher-discipline.html',styleUrls:['./teacher-management.scss','./feedback.scss']})
export class TeacherDiscipline {
 private readonly api=inject(DisciplineApiService);private readonly destroy=inject(DestroyRef);
 readonly rows=signal<TeacherDisciplineNotice[]>([]);readonly busy=signal(false);readonly error=signal('');
 constructor(){this.load();}
 label(a:DisciplineAction){return DISCIPLINE_ACTIONS.find(x=>x.code===a)?.label??a;}
 load(){if(this.busy())return;this.busy.set(true);this.error.set('');this.rows.set([]);this.api.mine().pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>this.rows.set(r.data),error:()=>this.error.set('Unable to load official disciplinary notices.')});}
}
