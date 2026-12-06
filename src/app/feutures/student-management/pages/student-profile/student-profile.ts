import { Component, ChangeDetectionStrategy, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, finalize, timeout, TimeoutError, distinctUntilChanged } from 'rxjs';
import { StudentManagementService } from '../../services/student-management.service';
import { AcademyAuthService } from '../../../../shared/services/academy-auth.service';
import { PermissionService } from '../../../../shared/authorization/services/permission.service';
import { PERMISSIONS } from '../../../../shared/authorization/constants/permissions.constants';
import type { StudentProfileDetails } from '../../models/student-management.model';
import { StudentLifecycle } from '../../components/student-lifecycle/student-lifecycle';
import { StudentInvitation } from '../../components/student-invitation/student-invitation';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Component({
  selector: 'app-student-profile',
  standalone: true,
  imports: [CommonModule, RouterLink, StudentLifecycle, StudentInvitation],
  templateUrl: './student-profile.html',
  styleUrls: ['./student-profile.scss', '../../styles/student-theme.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentProfile {
  private readonly api = inject(StudentManagementService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AcademyAuthService);
  readonly permissionService = inject(PermissionService);
  private readonly studentState = signal<StudentProfileDetails | null>(null);
  private readonly loadedIdentity = signal<string | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private readonly reloadCounter = signal(0);

  readonly studentId = toSignal(this.route.paramMap.pipe(
    map(params => params.get('id')?.trim().toLowerCase() ?? null),
    distinctUntilChanged(),
  ), { initialValue: this.route.snapshot.paramMap.get('id')?.trim().toLowerCase() ?? null });

  private readonly identity = computed(() => {
    const userId = this.auth.currentUser()?.id;
    const sessionId = this.auth.sessionId();
    return this.auth.isAuthenticated() && userId && sessionId ? `${userId}:${sessionId}` : null;
  });
  readonly canRead = computed(() => !!this.identity() && this.permissionService.ready() &&
    this.permissionService.userId() === this.auth.currentUser()?.id &&
    this.permissionService.hasPermission(PERMISSIONS.STUDENTS.READ));
  readonly student = computed(() => {
    const student = this.studentState();
    const identity = this.identity();
    return this.canRead() && identity && student && this.loadedIdentity() === identity &&
      student.userId.toLowerCase() === this.studentId() ? student : null;
  });
  readonly canEdit = computed(() => {
    const student = this.student();
    return !!student && this.canRead() && !['archived', 'suspended'].includes(student.status) &&
      this.permissionService.hasPermission(PERMISSIONS.STUDENTS.UPDATE);
  });
  readonly fullName = computed(() => {
    const s = this.student();
    return s ? [s.firstName, s.lastName].filter(Boolean).join(' ') : '';
  });
  readonly initials = computed(() => {
    const s = this.student();
    return s ? [s.firstName?.trim().charAt(0), s.lastName?.trim().charAt(0)].filter(Boolean).join('').toUpperCase() || 'S' : 'S';
  });

  constructor() {
    effect(onCleanup => {
      const studentId = this.studentId();
      const identity = this.identity();
      const allowed = this.canRead();
      const revision = this.reloadCounter();
      untracked(() => {
        this.studentState.set(null);
        this.loadedIdentity.set(null);
        this.error.set(null);
        this.loading.set(false);
        if (!allowed || !identity) return;
        if (!studentId || !UUID_PATTERN.test(studentId)) {
          this.error.set('Invalid student ID.');
          return;
        }
        this.loading.set(true);
        let cancelled = false;
        const isCurrent = () => !cancelled && this.identity() === identity && this.canRead() &&
          this.studentId() === studentId && this.reloadCounter() === revision;
        const subscription = this.api.getStudent(studentId).pipe(
          timeout(15000),
          finalize(() => { if (isCurrent()) this.loading.set(false); }),
        ).subscribe({
          next: response => {
            if (!isCurrent()) return;
            if (response?.success !== true || typeof response.data?.userId !== 'string' ||
                response.data.userId.toLowerCase() !== studentId || typeof response.data.firstName !== 'string' ||
                typeof response.data.status !== 'string' || !Array.isArray(response.data.addresses)) {
              this.error.set('Invalid student profile response.');
              return;
            }
            this.loadedIdentity.set(identity);
            this.studentState.set(response.data);
          },
          error: error => {
            if (!isCurrent()) return;
            this.error.set(error instanceof TimeoutError ? 'The request timed out. Please try again.' : this.api.getErrorMessage(error));
          },
        });
        onCleanup(() => { cancelled = true; subscription.unsubscribe(); });
      });
    });
  }
  refresh(): void {
    if (!this.canRead() || !this.identity() || this.loading()) return;
    this.reloadCounter.update(value => value + 1);
  }
  onStatusChanged(): void {
    if (!this.canRead() || !this.identity()) return;
    this.studentState.set(null);
    this.loadedIdentity.set(null);
    this.error.set(null);
    this.loading.set(true);
    this.reloadCounter.update(value => value + 1);
  }
  getLanguageName(code: string): string {
    const languages: Record<string, string> = { ps: 'Pashto — پښتو', fa: 'Dari — دری', en: 'English', ar: 'Arabic — العربية' };
    return languages[code] ?? code;
  }
}
