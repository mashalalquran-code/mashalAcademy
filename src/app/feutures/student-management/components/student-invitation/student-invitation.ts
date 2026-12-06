import {
  Component, ChangeDetectionStrategy, DestroyRef, computed,
  effect, inject, input, output, signal, untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, Subscription, timeout, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AcademyAuthService } from '../../../../shared/services/academy-auth.service';
import { PermissionService } from '../../../../shared/authorization/services/permission.service';
import { PERMISSIONS } from '../../../../shared/authorization/constants/permissions.constants';
import type { StudentProfileDetails } from '../../models/student-management.model';
import { StudentInvitationApiService, type InvitationStatus } from './student-invitation-api.service';

@Component({
  selector: 'app-student-invitation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './student-invitation.html',
  styleUrl: './student-invitation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentInvitation {
  private readonly api = inject(StudentInvitationApiService);
  private readonly auth = inject(AcademyAuthService);
  private readonly permissions = inject(PermissionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly student = input.required<StudentProfileDetails>();
  readonly profileChanged = output<void>();
  private readonly state = signal<InvitationStatus | null>(null);
  private readonly loadedContext = signal<string | null>(null);
  readonly loading = signal(false);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly statusError = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly confirm = signal(false);
  private readonly now = signal(Date.now());
  private readonly localWaitUntil = signal(0);
  private generation = 0;
  private readRequest?: Subscription;
  private writeRequest?: Subscription;
  private destroyed = false;

  private readonly identity = computed(() => {
    const userId = this.auth.currentUser()?.id;
    const sessionId = this.auth.sessionId();
    return this.auth.isAuthenticated() && userId && sessionId &&
      this.permissions.ready() && this.permissions.userId() === userId
      ? `${userId}:${sessionId}` : null;
  });

  readonly canRead = computed(() => !!this.identity() &&
    this.permissions.hasPermission(PERMISSIONS.STUDENTS.READ));

  private readonly context = computed(() => JSON.stringify([
    this.identity(), this.student().userId, this.student().status,
    this.student().isActive, this.student().accountActive,
    this.student().accountType, this.canRead(),
    this.permissions.hasPermission(PERMISSIONS.STUDENTS.INVITE),
  ]));

  readonly status = computed(() => this.canRead() &&
    this.loadedContext() === this.context() ? this.state() : null);

  readonly canInvite = computed(() => {
    const student = this.student();
    const status = this.status();
    return this.canRead() &&
      this.permissions.hasPermission(PERMISSIONS.STUDENTS.INVITE) &&
      student.userId !== this.auth.currentUser()?.id &&
      student.accountType === 'individual' && student.status === 'pending' &&
      student.isActive === false && student.accountActive === false &&
      !!status && status.studentStatus === 'pending' && status.isActive === false;
  });

  readonly remainingSeconds = computed(() => {
    const status = this.status();
    const value = status?.resendAvailableAt;
    const serverTime = value ? Date.parse(value) :
      status?.createdAt ? Date.parse(status.createdAt) + 60000 : 0;
    return Math.max(0, Math.ceil((Math.max(
      Number.isFinite(serverTime) ? serverTime : 0,
      this.localWaitUntil(),
    ) - this.now()) / 1000));
  });

  readonly canSend = computed(() => this.canInvite() && !this.loading() &&
    !this.sending() && !this.statusError() && this.remainingSeconds() === 0);

  readonly deliveryLabel = computed(() => {
    const status = this.status();
    if (!status?.id) return 'Not attempted';
    switch (status.deliveryStatus) {
      case 'sent': return 'Sent to SMTP';
      case 'failed': return 'Failed';
      case 'sending': return 'Awaiting delivery result';
      default: return 'Unknown';
    }
  });

  constructor() {
    timer(0, 1000).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.now.set(Date.now()));
    effect(() => {
      const context = this.context();
      const allowed = this.canRead();
      untracked(() => {
        ++this.generation;
        this.readRequest?.unsubscribe();
        this.writeRequest?.unsubscribe();
        this.state.set(null);
        this.loadedContext.set(null);
        this.loading.set(false);
        this.sending.set(false);
        this.confirm.set(false);
        this.error.set(null);
        this.statusError.set(null);
        this.message.set(null);
        this.localWaitUntil.set(0);
        if (allowed) this.loadStatus(context);
      });
    });
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      ++this.generation;
      this.readRequest?.unsubscribe();
      this.writeRequest?.unsubscribe();
    });
  }

  private isCurrent(generation: number, context: string): boolean {
    return !this.destroyed && this.generation === generation &&
      this.context() === context && this.canRead();
  }

  refresh(): void {
    if (!this.canRead() || this.loading() || this.sending()) return;
    this.confirm.set(false);
    this.loadStatus(this.context());
  }

  private loadStatus(context: string): void {
    const generation = this.generation;
    const studentId = this.student().userId;
    this.readRequest?.unsubscribe();
    this.loading.set(true);
    this.statusError.set(null);
    this.readRequest = this.api.getStatus(studentId).pipe(
      timeout(15000),
      finalize(() => {
        if (this.isCurrent(generation, context)) this.loading.set(false);
      }),
    ).subscribe({
      next: response => {
        if (!this.isCurrent(generation, context)) return;
        if (response?.success !== true || response.data?.studentId !== studentId ||
            typeof response.data.status !== 'string' ||
            typeof response.data.studentStatus !== 'string' ||
            typeof response.data.isActive !== 'boolean') {
          this.statusError.set('Invitation status could not be verified. Refresh to continue.');
          return;
        }
        this.state.set(response.data);
        this.loadedContext.set(context);
      },
      error: () => {
        if (this.isCurrent(generation, context)) {
          this.statusError.set('Unable to load invitation status. Refresh before sending.');
        }
      },
    });
  }

  requestConfirmation(): void {
    if (this.canSend()) this.confirm.set(true);
  }

  cancelConfirmation(): void { this.confirm.set(false); }

  send(): void {
    if (!this.confirm() || !this.canSend()) return;
    const generation = this.generation;
    const context = this.context();
    const studentId = this.student().userId;
    this.confirm.set(false);
    this.error.set(null);
    this.message.set(null);
    this.sending.set(true);
    // Client-side guard only. The backend enforces the authoritative limits.
    this.localWaitUntil.set(Date.now() + 60000);
    this.writeRequest = this.api.send(studentId).pipe(
      timeout(90000),
      finalize(() => {
        if (this.isCurrent(generation, context)) {
          this.sending.set(false);
          this.loadStatus(context);
        }
      }),
    ).subscribe({
      next: response => {
        if (!this.isCurrent(generation, context)) return;
        if (response?.success !== true || response.data?.studentId !== studentId) {
          this.error.set('Delivery could not be confirmed. Check status before retrying.');
          return;
        }
        this.message.set('Invitation submitted for email delivery. Ask the student to check their inbox.');
      },
      error: error => {
        if (!this.isCurrent(generation, context)) return;
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        if (status === 429) {
          this.error.set('Invitation limit reached. Wait before requesting another invitation.');
        } else if (status === 409) {
          this.error.set('Invitation is not currently allowed. Check the latest status and cooldown.');
        } else if (status === 403 || status === 401) {
          this.error.set('Your session or permission no longer allows this operation.');
        } else {
          this.error.set('Email delivery could not be confirmed. Check the inbox and refresh the status before retrying.');
        }
      },
    });
  }
}
