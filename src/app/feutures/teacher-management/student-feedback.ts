import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subject, switchMap, timer, of, catchError, map } from 'rxjs';
import { FeedbackApiService, COMPLAINT_STATUSES, PAGE_SIZE, type Category, type Complaint, type TeacherOption } from './feedback-api.service';

@Component({ selector: 'app-student-feedback', standalone: true, imports: [FormsModule, DatePipe], templateUrl: './student-feedback.html', styleUrls: ['./teacher-management.scss', './feedback.scss'] })
export class StudentFeedback {
  private readonly api = inject(FeedbackApiService);
  private readonly destroy = inject(DestroyRef);
  readonly categories = signal<Category[]>([]);
  readonly records = signal<Complaint[]>([]);
  readonly categoriesBusy = signal(false);
  readonly listBusy = signal(false);
  readonly submitting = signal(false);
  readonly categoriesError = signal('');
  readonly listError = signal('');
  readonly submitError = signal('');
  readonly message = signal('');
  readonly uncertain = signal(false);
  readonly historyChecked = signal(false);
  readonly offset = signal(0);
  readonly more = signal(false);
  readonly statuses = COMPLAINT_STATUSES;
  readonly pageSize = PAGE_SIZE;
  teacherCode = '';
  teacherSearch = '';
  readonly selectedTeacher = signal<TeacherOption | null>(null);
  readonly teacherOptions = signal<TeacherOption[]>([]);
  readonly searchBusy = signal(false);
  readonly searchError = signal('');
  private readonly searches = new Subject<string>();
  categoryCode = '';
  subject = '';
  description = '';
  status = '';

  constructor() {
    this.searches.pipe(switchMap(q => {
      if (q.length < 2) return of({data: [] as TeacherOption[], error: ''});
      return timer(350).pipe(switchMap(() => this.api.searchTeachers(q)),
        map(r => ({data:r.data,error:''})),
        catchError(() => of({data:[] as TeacherOption[],error:'Unable to search teachers. Please retry.'})));
    }), takeUntilDestroyed(this.destroy)).subscribe(r => {
      this.teacherOptions.set(r.data); this.searchError.set(r.error); this.searchBusy.set(false);
    });
    this.loadCategories(); this.load(0);
  }
  searchTeacher(value: string) {
    this.teacherSearch = value; this.teacherCode = ''; this.selectedTeacher.set(null);
    this.teacherOptions.set([]); this.searchError.set('');
    const q = value.trim(); this.searchBusy.set(q.length >= 2); this.searches.next(q);
  }
  chooseTeacher(t: TeacherOption) {
    this.searchTeacher(''); this.selectedTeacher.set(t); this.teacherCode = t.teacherCode;
  }
  loadCategories() {
    if (this.categoriesBusy()) return;
    this.categoriesBusy.set(true); this.categoriesError.set('');
    this.api.categories().pipe(takeUntilDestroyed(this.destroy), finalize(() => this.categoriesBusy.set(false))).subscribe({
      next: r => this.categories.set(r.data),
      error: () => { this.categories.set([]); this.categoriesError.set('Unable to load complaint categories. Please retry.'); },
    });
  }
  load(offset = 0) {
    if (this.listBusy()) return;
    this.listBusy.set(true); this.listError.set(''); this.records.set([]); this.more.set(false);
    this.api.mine(this.status, offset).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.listBusy.set(false))).subscribe({
      next: r => { this.records.set(r.data); this.offset.set(r.offset); this.more.set(r.hasMore); if (this.uncertain() && this.status === '' && offset === 0) this.historyChecked.set(true); },
      error: () => this.listError.set('Unable to load your complaints. Please retry.'),
    });
  }
  valid(): boolean {
    return this.selectedTeacher()?.teacherCode === this.teacherCode && /^TCH-\d+$/.test(this.teacherCode.trim()) && this.teacherCode.trim().length <= 64 && this.categories().some(c => c.code === this.categoryCode) && !!this.subject.trim() && this.subject.trim().length <= 200 && !!this.description.trim() && this.description.trim().length <= 10000;
  }
  submit() {
    if (!this.valid() || this.submitting() || this.uncertain() || this.categoriesBusy()) return;
    this.submitting.set(true); this.submitError.set(''); this.message.set('');
    this.api.submit({teacherCode: this.teacherCode.trim(), categoryCode: this.categoryCode, subject: this.subject.trim(), description: this.description.trim()}).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.submitting.set(false))).subscribe({
      next: r => { this.message.set('Complaint submitted. Reference: ' + r.data.id); this.searchTeacher(''); this.categoryCode = ''; this.subject = ''; this.description = ''; this.status = ''; this.load(0); },
      error: (e: {status?: number}) => {
        if (e.status === 400 || e.status === 404) { this.submitError.set('Check the teacher code, category and required fields.'); }
        else if (e.status === 403 || e.status === 401) { this.submitError.set('A verified student account is required.'); }
        else if (e.status === 429) { this.submitError.set('Too many requests. Try again later.'); }
        else { this.uncertain.set(true); this.historyChecked.set(false); this.status = ''; this.submitError.set('Submission could not be confirmed. Check your complaint history before submitting again.'); }
      },
    });
  }
  checkHistory() { this.status = ''; this.load(0); }
  confirmChecked() { if (!this.historyChecked()) return; this.uncertain.set(false); this.submitError.set(''); }
}
