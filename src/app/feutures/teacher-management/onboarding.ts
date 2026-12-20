import { Component, ChangeDetectionStrategy, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TeacherApiService, type TeacherOnboardingRow } from './teacher-api.service';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
@Component({selector:'app-teacher-onboarding', standalone:true, imports:[RouterLink], templateUrl:'./onboarding.html',styleUrl:'./teacher-management.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class TeacherOnboarding {
  private readonly api=inject(TeacherApiService);
  private readonly destroy=inject(DestroyRef);
  private readonly auth=inject(AcademyAuthService);
  readonly rows=signal<TeacherOnboardingRow[]>([]);
  readonly loading=signal(false); readonly busy=signal<string|null>(null);
  readonly error=signal(''); readonly message=signal(''); readonly offset=signal(0); readonly hasMore=signal(false);
  constructor(){this.load(0);}
  load(offset=this.offset()){
    if(this.loading()||this.busy())return;
    const session=this.auth.sessionId(); this.loading.set(true); this.error.set('');
    this.api.onboarding(offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.loading.set(false))).subscribe({
      next:r=>{if(session!==this.auth.sessionId())return; this.rows.set(r.data);this.offset.set(offset);this.hasMore.set(r.hasMore);},
      error:e=>{if(session===this.auth.sessionId())this.error.set(this.describe(e));}
    });
  }
  invite(row:TeacherOnboardingRow){
    if(this.busy()||this.loading()||row.loginEnabled)return;
    const session=this.auth.sessionId(); this.busy.set(row.userId);this.error.set('');this.message.set('');
    this.api.invite(row.userId).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(null))).subscribe({
      next:()=>{if(session!==this.auth.sessionId())return;this.message.set('Invitation queued. Refresh to check SMTP acceptance.');this.busy.set(null);this.load();},
      error:e=>{if(session===this.auth.sessionId())this.error.set(this.describe(e));}
    });
  }
  private describe(e:any):string{const m=e?.error?.message;return Array.isArray(m)?m.join(' · '):typeof m==='string'?m:'Request failed. Check your connection and permissions.';}
}
