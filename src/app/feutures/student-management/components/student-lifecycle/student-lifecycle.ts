import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import {
  ReactiveFormsModule,
  FormControl,
  Validators,
} from '@angular/forms';

import {
  finalize,
  timeout,
  Subscription,
} from 'rxjs';

import {
  StudentManagementService,
} from '../../services/student-management.service';

import {
  AcademyAuthService,
} from '../../../../shared/services/academy-auth.service';

import {
  PermissionService,
} from '../../../../shared/authorization/services/permission.service';

import {
  PERMISSIONS,
} from '../../../../shared/authorization/constants/permissions.constants';

import type {
  StudentLifecycleAction,
  StudentProfileDetails,
} from '../../models/student-management.model';


// =====================================
// LIFECYCLE ACTION CONFIGURATION
// =====================================

const ACTION_CONFIG = {

  suspend: {

    title: 'Suspend Student',

    buttonText: 'Suspend Account',

    description:

      'The student will no longer be able to sign in. Existing sessions and unused invitations will be revoked.',

    permission: PERMISSIONS.STUDENTS.SUSPEND,

    targetStatus: 'suspended',

    allowedStatuses: ['active'],

  },

  reactivate: {

    title: 'Reactivate Student',

    buttonText: 'Reactivate Account',

    description:

      'The student will be able to sign in again using the existing password. Previous sessions will remain revoked.',

    permission: PERMISSIONS.STUDENTS.ACTIVATE,

    targetStatus: 'active',

    allowedStatuses: ['suspended'],

  },

  archive: {

    title: 'Archive Student',

    buttonText: 'Archive Account',

    description:

      'The student account will be disabled and archived. All existing sessions and unused invitations will be revoked. Historical records will be preserved.',

    permission: PERMISSIONS.STUDENTS.ARCHIVE,

    targetStatus: 'archived',

    allowedStatuses: [

      'pending',

      'active',

      'inactive',

      'suspended',

      'graduated',

    ],

  },

} as const;


// =====================================
// COMPONENT
// =====================================

@Component({

  selector: 'app-student-lifecycle',

  standalone: true,

  imports: [

    ReactiveFormsModule,

  ],

  templateUrl: './student-lifecycle.html',

  styleUrl: './student-lifecycle.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class StudentLifecycle {

  // =====================================
  // DEPENDENCY INJECTION
  // =====================================

  private readonly api =
    inject(StudentManagementService);

  private readonly auth =
    inject(AcademyAuthService);

  private readonly permissions =
    inject(PermissionService);

  private readonly destroyRef =
    inject(DestroyRef);


  // =====================================
  // COMPONENT INPUT AND OUTPUT
  // =====================================

  readonly student =
    input.required<StudentProfileDetails>();

  readonly statusChanged =
    output<void>();


  // =====================================
  // DIALOG REFERENCE
  // =====================================

  private readonly dialog =
    viewChild<ElementRef<HTMLDialogElement>>(
      'lifecycleDialog',
    );


  // =====================================
  // COMPONENT STATE
  // =====================================

  readonly selectedAction =
    signal<StudentLifecycleAction | null>(null);

  readonly submitting =
    signal(false);

  readonly submitted =
    signal(false);

  readonly error =
    signal<string | null>(null);

  readonly requiresReload =
    signal(false);

  private requestSubscription:
    Subscription | null = null;


  // =====================================
  // FORM
  // =====================================

  readonly reason = new FormControl('', {

    nonNullable: true,

    validators: [

      Validators.required,

      Validators.minLength(5),

      Validators.maxLength(500),

      Validators.pattern(/\S/),

    ],

  });


  // =====================================
  // SESSION IDENTITY
  // =====================================

  private readonly identity = computed(() => {

    const userId =
      this.auth.currentUser()?.id;

    const sessionId =
      this.auth.sessionId();

    if (

      !this.auth.isAuthenticated() ||

      !userId ||

      !sessionId ||

      this.permissions.userId() !== userId

    ) {

      return null;

    }

    return `${userId}:${sessionId}`;

  });


  // =====================================
  // AVAILABLE ACTIONS
  // =====================================

  readonly canSuspend = computed(() =>

    this.canPerform('suspend'),

  );

  readonly canReactivate = computed(() =>

    this.canPerform('reactivate'),

  );

  readonly canArchive = computed(() =>

    this.canPerform('archive'),

  );


  readonly hasActions = computed(() =>

    this.canSuspend() ||

    this.canReactivate() ||

    this.canArchive(),

  );


  // =====================================
  // SELECTED ACTION CONFIG
  // =====================================

  readonly actionConfig = computed(() => {

    const action =
      this.selectedAction();

    return action

      ? ACTION_CONFIG[action]

      : null;

  });


  readonly studentName = computed(() => {

    const student =
      this.student();

    return [

      student.firstName,

      student.lastName,

    ]

      .filter(Boolean)

      .join(' ');

  });


  // =====================================
  // COMPONENT INITIALIZATION
  // =====================================

  constructor() {

    // Clear the dialog when the student,
    // session or permissions change.

    effect(() => {

      const identity =
        this.identity();

      const studentId =
        this.student().userId;

      const status =
        this.student().status;

      const granted =
        this.permissions.permissionCodes();

      untracked(() => {

        this.requestSubscription?.unsubscribe();

        this.requestSubscription = null;

        this.submitting.set(false);

        this.requiresReload.set(false);

        this.resetDialog();

      });

    });


    this.destroyRef.onDestroy(() => {

      this.requestSubscription?.unsubscribe();

    });

  }


  // =====================================
  // CHECK ACTION AUTHORIZATION
  // =====================================

  private canPerform(

    action: StudentLifecycleAction,

  ): boolean {

    const student =
      this.student();

    const config =
      ACTION_CONFIG[action];

    const statuses:
      readonly string[] = config.allowedStatuses;

    if (

      !this.identity() ||

      !this.permissions.ready() ||

      student.userId ===
        this.auth.currentUser()?.id

    ) {

      return false;

    }


    if (

      !this.permissions.hasAllPermissions([

        PERMISSIONS.STUDENTS.READ,

        config.permission,

      ])

    ) {

      return false;

    }


    if (!statuses.includes(student.status)) {

      return false;

    }


    // Reactivation requires verified identity.

    if (

      action === 'reactivate' &&

      !student.emailVerifiedAt

    ) {

      return false;

    }

    if (

      action === 'reactivate' &&

      student.accountType !== 'individual' &&

      !student.accountActive

    ) {

      return false;

    }

    return true;

  }


  // =====================================
  // OPEN CONFIRMATION DIALOG
  // =====================================

  openDialog(

    action: StudentLifecycleAction,

  ): void {

    if (

      !this.canPerform(action) ||

      this.submitting() ||

      this.requiresReload()

    ) {

      return;

    }

    const dialog =
      this.dialog()?.nativeElement;

    if (!dialog || dialog.open) {

      return;

    }

    this.reason.reset('');

    this.submitted.set(false);

    this.error.set(null);

    this.selectedAction.set(action);

    dialog.showModal();

  }


  // =====================================
  // CLOSE DIALOG
  // =====================================

  closeDialog(): void {

    if (this.submitting()) {

      return;

    }

    this.resetDialog();

  }


  onDialogCancel(event: Event): void {

    event.preventDefault();

    if (!this.submitting()) {

      this.closeDialog();

    }

  }


  private resetDialog(): void {

    const dialog =
      this.dialog()?.nativeElement;

    if (dialog?.open) {

      dialog.close();

    }

    this.selectedAction.set(null);

    this.reason.reset('');

    this.submitted.set(false);

    this.error.set(null);

  }


  // =====================================
  // CONFIRM LIFECYCLE OPERATION
  // =====================================

  confirmAction(): void {

    const action =
      this.selectedAction();

    const identity =
      this.identity();

    const student =
      this.student();

    if (

      !action ||

      !identity ||

      !this.canPerform(action) ||

      this.submitting() ||

      this.requiresReload()

    ) {

      return;

    }


    this.submitted.set(true);

    this.error.set(null);

    const reason =
      this.reason.value.trim();


    if (

      this.reason.invalid ||

      reason.length < 5 ||

      reason.length > 500

    ) {

      this.reason.markAsTouched();

      this.error.set(

        'Enter a valid reason between 5 and 500 characters.',

      );

      return;

    }


    const studentId =
      student.userId;

    const previousStatus =
      student.status;

    const config =
      ACTION_CONFIG[action];


    // Prevent stale responses from
    // affecting another student or session.

    const isCurrent = () =>

      this.identity() === identity &&

      this.student().userId === studentId &&

      this.student().status === previousStatus &&

      this.selectedAction() === action &&

      this.canPerform(action);


    this.submitting.set(true);


    this.requestSubscription = this.api

      .changeStudentStatus(

        studentId,

        action,

        { reason },

      )

      .pipe(

        timeout(20000),

        finalize(() => {

          if (isCurrent()) {

            this.submitting.set(false);

          }

        }),

      )

      .subscribe({

        next: response => {

          if (!isCurrent()) {

            return;

          }


          if (

            response?.success !== true ||

            response.data?.userId !== studentId ||

            response.data.status !== config.targetStatus

          ) {

            this.requiresReload.set(true);

            this.error.set(

              'The operation could not be confirmed. Reload the student profile before trying again.',

            );

            return;

          }


          // Prevent repeated operations
          // using the old student status.

          this.requiresReload.set(true);

          this.submitting.set(false);

          this.resetDialog();

          // Reload parent student profile.

          this.statusChanged.emit();

        },


        error: error => {

          if (!isCurrent()) {

            return;

          }

          const status =
            error?.status;


          // Network errors may happen after
          // a successful database transaction.

          if (

            status === undefined ||

            status === 0 ||

            status === 409 ||

            status >= 500

          ) {

            this.requiresReload.set(true);

            this.error.set(

              'The operation could not be confirmed or the student status has changed. Reload the profile before retrying.',

            );

            return;

          }


          this.error.set(

            this.api.getErrorMessage(error),

          );

        },

      });

  }


  // =====================================
  // RELOAD CURRENT STUDENT
  // =====================================

  reloadStudent(): void {

    if (this.submitting()) {

      return;

    }

    this.resetDialog();

    this.statusChanged.emit();

  }

}