import {
  Component,
  ChangeDetectionStrategy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import {
  CommonModule,
} from '@angular/common';

import {
  ActivatedRoute,
  RouterLink,
} from '@angular/router';

import {
  toSignal,
} from '@angular/core/rxjs-interop';

import {
  map,
  finalize,
  timeout,
  TimeoutError,
  distinctUntilChanged,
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

import {
  StudentLifecycle,
} from '../../components/student-lifecycle/student-lifecycle';

import type {
  StudentProfileDetails,
} from '../../models/student-management.model';


// =====================================
// VALIDATION CONSTANTS
// =====================================

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


// =====================================
// STUDENT PROFILE COMPONENT
// =====================================

@Component({

  selector: 'app-student-profile',

  standalone: true,

  imports: [
    CommonModule,
    RouterLink,
    StudentLifecycle,
  ],

  templateUrl: './student-profile.html',

  styleUrls: [
    './student-profile.scss',
    '../../styles/student-theme.scss',
  ],

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class StudentProfile {

  // =====================================
  // DEPENDENCY INJECTION
  // =====================================

  private readonly api =
    inject(StudentManagementService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly auth =
    inject(AcademyAuthService);

  readonly permissionService =
    inject(PermissionService);


  // =====================================
  // COMPONENT STATE
  // =====================================

  private readonly studentState =
    signal<StudentProfileDetails | null>(null);

  private readonly loadedIdentity =
    signal<string | null>(null);

  readonly loading =
    signal(false);

  readonly error =
    signal<string | null>(null);

  private readonly reloadCounter =
    signal(0);


  // =====================================
  // ROUTE ID
  // =====================================

  readonly studentId = toSignal(

    this.route.paramMap.pipe(

      map(params =>
        params.get('id')?.trim().toLowerCase()
          ?? null,
      ),

      distinctUntilChanged(),

    ),

    {
      initialValue:
        this.route.snapshot.paramMap
          .get('id')?.trim().toLowerCase()
          ?? null,
    },

  );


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

      !sessionId

    ) {

      return null;

    }

    return `${userId}:${sessionId}`;

  });


  // =====================================
  // READ PERMISSION
  // =====================================

  readonly canRead = computed(() => {

    const userId =
      this.auth.currentUser()?.id;

    return !!this.identity() &&

      this.permissionService.ready() &&

      this.permissionService.userId() === userId &&

      this.permissionService.hasPermission(

        PERMISSIONS.STUDENTS.READ,

      );

  });


  // =====================================
  // SESSION-SAFE STUDENT INFORMATION
  // =====================================

  readonly student = computed(() => {

    const student =
      this.studentState();

    const identity =
      this.identity();

    if (

      !this.canRead() ||

      !identity ||

      !student ||

      this.loadedIdentity() !== identity ||

      student.userId.toLowerCase() !==
        this.studentId()

    ) {

      return null;

    }

    return student;

  });


  // =====================================
  // EDIT STUDENT PERMISSION
  // =====================================

  readonly canEdit = computed(() => {

    const student =
      this.student();

    return !!student &&

      this.canRead() &&

      student.status !== 'archived' &&

      this.permissionService.hasPermission(

        PERMISSIONS.STUDENTS.UPDATE,

      );

  });


  // =====================================
  // STUDENT FULL NAME
  // =====================================

  readonly fullName = computed(() => {

    const student =
      this.student();

    if (!student) {

      return '';

    }

    return [

      student.firstName,

      student.lastName,

    ]

      .filter(Boolean)

      .join(' ');

  });


  // =====================================
  // STUDENT AVATAR INITIALS
  // =====================================

  readonly initials = computed(() => {

    const student =
      this.student();

    if (!student) {

      return 'S';

    }

    return [

      student.firstName?.trim().charAt(0),

      student.lastName?.trim().charAt(0),

    ]

      .filter(Boolean)

      .join('')

      .toUpperCase()

      || 'S';

  });


  // =====================================
  // AUTOMATIC PROFILE LOADING
  // =====================================

  constructor() {

    effect(onCleanup => {

      const studentId =
        this.studentId();

      const identity =
        this.identity();

      const allowed =
        this.canRead();

      const revision =
        this.reloadCounter();


      untracked(() => {

        // Clear previous profile information.

        this.studentState.set(null);

        this.loadedIdentity.set(null);

        this.error.set(null);

        this.loading.set(false);


        // Verify current authorization.

        if (!allowed || !identity) {

          return;

        }


        // Validate student UUID.

        if (

          !studentId ||

          !UUID_PATTERN.test(studentId)

        ) {

          this.error.set(

            'Invalid student ID.',

          );

          return;

        }


        this.loading.set(true);

        let cancelled = false;


        // =================================
        // VERIFY CURRENT REQUEST
        // =================================

        const isCurrent = (): boolean =>

          !cancelled &&

          this.identity() === identity &&

          this.canRead() &&

          this.studentId() === studentId &&

          this.reloadCounter() === revision;


        // =================================
        // FETCH STUDENT PROFILE
        // =================================

        const subscription = this.api

          .getStudent(studentId)

          .pipe(

            timeout(15000),

            finalize(() => {

              if (isCurrent()) {

                this.loading.set(false);

              }

            }),

          )

          .subscribe({

            next: response => {

              if (!isCurrent()) {

                return;

              }


              // Validate backend response.

              if (

                response?.success !== true ||

                typeof response.data?.userId
                  !== 'string' ||

                response.data.userId.toLowerCase()
                  !== studentId ||

                typeof response.data.firstName
                  !== 'string' ||

                typeof response.data.status
                  !== 'string' ||

                !Array.isArray(
                  response.data.addresses,
                )

              ) {

                this.error.set(

                  'Invalid student profile response.',

                );

                return;

              }


              // Save profile for current session.

              this.loadedIdentity.set(identity);

              this.studentState.set(

                response.data,

              );

            },


            // =================================
            // HTTP ERROR HANDLING
            // =================================

            error: error => {

              if (!isCurrent()) {

                return;

              }

              if (error instanceof TimeoutError) {

                this.error.set(

                  'The request timed out. Please try again.',

                );

                return;

              }

              this.error.set(

                this.api.getErrorMessage(error),

              );

            },

          });


        // =================================
        // CANCEL PREVIOUS REQUEST
        // =================================

        onCleanup(() => {

          cancelled = true;

          subscription.unsubscribe();

        });

      });

    });

  }


  // =====================================
  // REFRESH STUDENT PROFILE
  // =====================================

  refresh(): void {

    if (

      !this.canRead() ||

      !this.identity() ||

      this.loading()

    ) {

      return;

    }

    this.reloadCounter.update(

      value => value + 1,

    );

  }


  // =====================================
  // LIFECYCLE STATUS CHANGED
  // =====================================

  onStatusChanged(): void {

    if (

      !this.canRead() ||

      !this.identity()

    ) {

      return;

    }

    // Immediately remove outdated profile data.

    this.studentState.set(null);

    this.loadedIdentity.set(null);

    this.error.set(null);

    this.loading.set(true);

    // Fetch the latest status from backend.

    this.reloadCounter.update(

      value => value + 1,

    );

  }


  // =====================================
  // LANGUAGE DISPLAY
  // =====================================

  getLanguageName(code: string): string {

    const languages: Record<string, string> = {

      ps: 'Pashto — پښتو',

      fa: 'Dari — دری',

      en: 'English',

      ar: 'Arabic — العربية',

    };

    return languages[code] ?? code;

  }

}