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

    targetStatuses: ['suspended'],

    allowedStatuses: ['active'],

  },

  reactivate: {

    title: 'Reactivate Student',

    buttonText: 'Reactivate Account',

    description:
      'The student will be able to sign in again using the existing password. Previous sessions will remain revoked.',

    permission: PERMISSIONS.STUDENTS.ACTIVATE,

    targetStatuses: ['active'],

    allowedStatuses: ['suspended'],

  },

  archive: {

    title: 'Archive Student',

    buttonText: 'Archive Account',

    description:
      'The student account will be disabled and archived. All existing sessions and unused invitations will be revoked. Historical records will be preserved.',

    permission: PERMISSIONS.STUDENTS.ARCHIVE,

    targetStatuses: ['archived'],

    allowedStatuses: [

      'pending',

      'active',

      'inactive',

      'suspended',

      'graduated',

    ],

  },

  restore: {

    title: 'Restore Student',

    buttonText: 'Restore Account',

    description:
      'The archived student will be restored to suspended or pending status. Login will remain disabled until the required activation process is completed.',

    permission: PERMISSIONS.STUDENTS.RESTORE,

    targetStatuses: [

      'pending',

      'suspended',

    ],

    allowedStatuses: ['archived'],

  },

} as const;


// =====================================
// STUDENT LIFECYCLE COMPONENT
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

  private destroyed = false;


  // =====================================
  // FORM VALIDATION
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

  readonly canRestore = computed(() =>

    this.canPerform('restore'),

  );


  readonly hasActions = computed(() =>

    this.canSuspend() ||

    this.canReactivate() ||

    this.canArchive() ||

    this.canRestore(),

  );


  // =====================================
  // SELECTED ACTION CONFIGURATION
  // =====================================

  readonly actionConfig = computed(() => {

    const action =
      this.selectedAction();

    return action

      ? ACTION_CONFIG[action]

      : null;

  });


  // =====================================
  // STUDENT NAME
  // =====================================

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
  // SECURITY CONTEXT
  // =====================================

  private readonly securityContext = computed(() => {

    const student =
      this.student();

    return JSON.stringify([

      this.identity(),

      student.userId,

      student.status,

      this.permissions.ready(),

      [...this.permissions.permissionCodes()].sort(),

      this.canSuspend(),

      this.canReactivate(),

      this.canArchive(),

      this.canRestore(),

    ]);

  });


  // =====================================
  // COMPONENT INITIALIZATION
  // =====================================

  constructor() {

    let previousContext: string | null = null;

    effect(() => {

      const currentContext =
        this.securityContext();

      if (currentContext === previousContext) {

        return;

      }

      previousContext = currentContext;


      untracked(() => {

        const wasSubmitting =
          this.submitting();

        const needsReload =
          this.requiresReload();

        this.requestSubscription?.unsubscribe();

        this.requestSubscription = null;

        this.submitting.set(false);

        this.resetDialog();

        // Require a fresh profile if an operation
        // was interrupted by a context change.

        this.requiresReload.set(

          wasSubmitting || needsReload,

        );

      });

    });


    this.destroyRef.onDestroy(() => {

      this.destroyed = true;

      this.requestSubscription?.unsubscribe();

      this.requestSubscription = null;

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

    const allowedStatuses:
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


    if (!allowedStatuses.includes(student.status)) {

      return false;

    }


    // ===================================
    // REACTIVATION SECURITY
    // ===================================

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


  // =====================================
  // RESET DIALOG
  // =====================================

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

      this.destroyed ||

      !action ||

      !identity ||

      !this.canPerform(action) ||

      this.submitting() ||

      this.requiresReload()

    ) {

      return;

    }


    // ===================================
    // VALIDATE REASON
    // ===================================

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

    const targetStatuses:
      readonly string[] = config.targetStatuses;

    const context =
      this.securityContext();


    // ===================================
    // VERIFY CURRENT REQUEST CONTEXT
    // ===================================

    const isCurrent = (): boolean =>

      !this.destroyed &&

      this.identity() === identity &&

      this.securityContext() === context &&

      this.student().userId === studentId &&

      this.student().status === previousStatus &&

      this.selectedAction() === action &&

      this.canPerform(action);


    this.submitting.set(true);


    // ===================================
    // EXECUTE API REQUEST
    // ===================================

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


          const data =
            response?.data;


          // =============================
          // VALIDATE BACKEND RESPONSE
          // =============================

          if (

            response?.success !== true ||

            !data ||

            data.userId !== studentId ||

            data.previousStatus !== previousStatus ||

            !targetStatuses.includes(data.status) ||

            data.isActive !==
              (action === 'reactivate') ||

            typeof data.accountActive !== 'boolean'

          ) {

            this.requiresReload.set(true);

            this.error.set(

              'The operation could not be confirmed. Reload the student profile before trying again.',

            );

            return;

          }


          // =============================
          // VALIDATE ACCOUNT STATUS
          // =============================

          const expectedAccountActive =

            student.accountType === 'individual'

              ? action === 'reactivate'

              : student.accountActive;


          if (

            data.accountActive !==
              expectedAccountActive

          ) {

            this.requiresReload.set(true);

            this.error.set(

              'Unexpected account status. Reload the student profile before continuing.',

            );

            return;

          }


          // =============================
          // SUCCESS
          // =============================

          this.requiresReload.set(true);

          this.submitting.set(false);

          this.resetDialog();


          // Reload the latest student profile.

          this.statusChanged.emit();

        },


        // ===============================
        // ERROR HANDLING
        // ===============================

        error: error => {

          if (!isCurrent()) {

            return;

          }


          const status =
            error?.status;


          // A network failure does not prove
          // the database transaction failed.

          if (

            status === undefined ||

            status === 0 ||

            status === 401 ||

            status === 403 ||

            status === 409 ||

            status >= 500

          ) {

            this.requiresReload.set(true);

            this.error.set(

              'The operation could not be confirmed or access has changed. Reload the profile before retrying.',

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