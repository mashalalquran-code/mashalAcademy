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
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import type {
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';

import {
  ActivatedRoute,
  RouterLink,
} from '@angular/router';

import {
  toSignal,
} from '@angular/core/rxjs-interop';

import {
  map,
  distinctUntilChanged,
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
  StudentProfileDetails,
  UpdateStudentRequest,
} from '../../models/student-management.model';


// =====================================
// VALIDATION
// =====================================

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PHONE_PATTERN =
  /^\+[1-9]\d{6,14}$/;


function requiredText(
  control: AbstractControl,
): ValidationErrors | null {

  return typeof control.value === 'string' &&
    control.value.trim().length > 0

    ? null

    : { required: true };

}


function birthDateValidator(
  control: AbstractControl,
): ValidationErrors | null {

  const value = control.value;

  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { invalidDate: true };
  }

  const date =
    new Date(`${value}T00:00:00.000Z`);

  if (

    Number.isNaN(date.getTime()) ||

    date.toISOString().slice(0, 10) !== value

  ) {

    return { invalidDate: true };

  }

  const today =
    new Date().toISOString().slice(0, 10);

  return value > today

    ? { futureDate: true }

    : null;

}


function timezoneValidator(
  control: AbstractControl,
): ValidationErrors | null {

  try {

    new Intl.DateTimeFormat('en', {

      timeZone: control.value,

    });

    return null;

  } catch {

    return { invalidTimezone: true };

  }

}


function emergencyContactValidator(
  control: AbstractControl,
): ValidationErrors | null {

  const values = [

    control.get('emergencyContactName')?.value,

    control.get('emergencyContactPhone')?.value,

    control.get('emergencyRelationship')?.value,

  ].map(value =>

    String(value ?? '').trim(),

  );

  if (

    values.every(value => !value) ||

    values.every(value => !!value)

  ) {

    return null;

  }

  return {

    incompleteEmergencyContact: true,

  };

}


// =====================================
// EDITABLE FIELDS
// =====================================

const REQUIRED_FIELDS = new Set<string>([

  'firstName',

  'gender',

  'preferredLanguage',

  'timezone',

]);


// =====================================
// COMPONENT
// =====================================

@Component({

  selector: 'app-edit-student',

  standalone: true,

  imports: [

    CommonModule,

    ReactiveFormsModule,

    RouterLink,

  ],

  templateUrl: './edit-student.html',

   styleUrls: [
    './edit-student.scss',
    '../../styles/student-theme.scss',
  ],
  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class EditStudent {

  // =====================================
  // DEPENDENCY INJECTION
  // =====================================

  private readonly api =
    inject(StudentManagementService);

  private readonly fb =
    inject(FormBuilder).nonNullable;

  private readonly auth =
    inject(AcademyAuthService);

  private readonly route =
    inject(ActivatedRoute);

  readonly permissionService =
    inject(PermissionService);


  // =====================================
  // COMPONENT STATE
  // =====================================

  private readonly studentState =
    signal<StudentProfileDetails | null>(null);

  private readonly loadedIdentity =
    signal<string | null>(null);

  private readonly originalValues =
    signal<UpdateStudentRequest | null>(null);

  readonly loading = signal(false);

  readonly saving = signal(false);

  readonly submitted = signal(false);

  readonly loadError =
    signal<string | null>(null);

  readonly saveError =
    signal<string | null>(null);

  readonly successMessage =
    signal<string | null>(null);

  readonly changedFields =
    signal<string[]>([]);

  readonly requiresReload =
    signal(false);

  private readonly reloadCounter =
    signal(0);

  private saveSubscription:
    Subscription | null = null;


  // =====================================
  // ROUTE PARAMETER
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

    return this.auth.isAuthenticated() &&
      userId &&
      sessionId

      ? `${userId}:${sessionId}`

      : null;

  });


  // =====================================
  // PERMISSION CHECK
  // =====================================

  readonly canEdit = computed(() =>

    this.permissionService.hasAllPermissions([

      PERMISSIONS.STUDENTS.READ,

      PERMISSIONS.STUDENTS.UPDATE,

    ]),

  );


  // =====================================
  // SESSION-SAFE PROFILE
  // =====================================

  readonly student = computed(() => {

    const student =
      this.studentState();

    const identity =
      this.identity();

    if (

      !student ||

      !identity ||

      !this.canEdit() ||

      this.loadedIdentity() !== identity ||

      student.userId.toLowerCase() !==
        this.studentId()

    ) {

      return null;

    }

    return student;

  });


  readonly isArchived = computed(() =>

    this.student()?.status === 'archived',

  );


  // =====================================
  // FORM OPTIONS
  // =====================================

  readonly genders = computed(() => {

    const options = [

      { code: 'male', name: 'Male' },

      { code: 'female', name: 'Female' },

      { code: 'other', name: 'Other' },

    ];

    const student = this.student();

    if (

      student?.gender &&

      !options.some(item =>
        item.code === student.gender
      )

    ) {

      options.push({

        code: student.gender,

        name:
          student.genderName || student.gender,

      });

    }

    return options;

  });


  readonly languages = [

    { code: 'ps', name: 'Pashto — پښتو' },

    { code: 'fa', name: 'Dari — دری' },

    { code: 'en', name: 'English' },

    { code: 'ar', name: 'Arabic — العربية' },

  ];


  readonly today =
    new Date().toISOString().slice(0, 10);


  // =====================================
  // EDIT STUDENT FORM
  // =====================================

  readonly form = this.fb.group({

    firstName: [

      '',

      [
        requiredText,
        Validators.maxLength(100),
      ],

    ],

    lastName: [

      '',
      Validators.maxLength(100),

    ],

    fatherName: [

      '',
      Validators.maxLength(100),

    ],

    gender: [

      '',
      Validators.required,

    ],

    dateOfBirth: [

      '',
      birthDateValidator,

    ],

    phone: [

      '',
      Validators.pattern(PHONE_PATTERN),

    ],

    preferredLanguage: [

      'ps',
      Validators.required,

    ],

    timezone: [

      'Asia/Kabul',

      [
        Validators.required,
        Validators.maxLength(64),
        timezoneValidator,
      ],

    ],

    educationLevel: [

      '',
      Validators.maxLength(50),

    ],

    gradeOrClass: [

      '',
      Validators.maxLength(50),

    ],

    schoolName: [

      '',
      Validators.maxLength(150),

    ],

    interests: [

      '',
      Validators.maxLength(2000),

    ],

    emergencyContactName: [

      '',
      Validators.maxLength(100),

    ],

    emergencyContactPhone: [

      '',
      Validators.pattern(PHONE_PATTERN),

    ],

    emergencyRelationship: [

      '',
      Validators.maxLength(50),

    ],

    notes: [

      '',
      Validators.maxLength(2000),

    ],

  }, {

    validators: emergencyContactValidator,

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
        this.canEdit();

      const revision =
        this.reloadCounter();


      untracked(() => {

        // Cancel previous update requests.

        this.saveSubscription?.unsubscribe();

        this.saveSubscription = null;


        // Clear previous student information.

        this.studentState.set(null);

        this.loadedIdentity.set(null);

        this.originalValues.set(null);

        this.form.reset();

        this.loading.set(false);

        this.saving.set(false);

        this.submitted.set(false);

        this.loadError.set(null);

        this.saveError.set(null);

        this.successMessage.set(null);

        this.changedFields.set([]);

        this.requiresReload.set(false);


        if (!allowed || !identity) {

          return;

        }


        if (

          !studentId ||

          !UUID_PATTERN.test(studentId)

        ) {

          this.loadError.set(
            'Invalid student ID.',
          );

          return;

        }


        this.loading.set(true);

        let cancelled = false;


        const isCurrent = () =>

          !cancelled &&

          this.identity() === identity &&

          this.studentId() === studentId &&

          this.canEdit() &&

          this.reloadCounter() === revision;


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


              if (

                response?.success !== true ||

                typeof response.data?.userId
                  !== 'string' ||

                response.data.userId.toLowerCase()
                  !== studentId

              ) {

                this.loadError.set(
                  'Invalid student profile response.',
                );

                return;

              }


              this.loadedIdentity.set(identity);

              this.studentState.set(response.data);

              this.populateForm(response.data);

              this.originalValues.set(

                this.normalizedValues(),

              );

            },

            error: error => {

              if (isCurrent()) {

                this.loadError.set(

                  this.api.getErrorMessage(error),

                );

              }

            },

          });


        onCleanup(() => {

          cancelled = true;

          subscription.unsubscribe();

          this.saveSubscription?.unsubscribe();

        });

      });

    });

  }


  // =====================================
  // POPULATE EXISTING STUDENT DATA
  // =====================================

  private populateForm(
    student: StudentProfileDetails,
  ): void {

    this.form.reset({

      firstName:
        student.firstName ?? '',

      lastName:
        student.lastName ?? '',

      fatherName:
        student.fatherName ?? '',

      gender:
        student.gender ?? '',

      dateOfBirth:
        student.dateOfBirth ?? '',

      phone:
        student.phone ?? '',

      preferredLanguage:
        student.preferredLanguage ?? 'ps',

      timezone:
        student.timezone ?? 'Asia/Kabul',

      educationLevel:
        student.educationLevel ?? '',

      gradeOrClass:
        student.gradeOrClass ?? '',

      schoolName:
        student.schoolName ?? '',

      interests:
        student.interests ?? '',

      emergencyContactName:
        student.emergencyContactName ?? '',

      emergencyContactPhone:
        student.emergencyContactPhone ?? '',

      emergencyRelationship:
        student.emergencyRelationship ?? '',

      notes:
        student.notes ?? '',

    });

  }


  // =====================================
  // NORMALIZE VALUES
  // =====================================

  private normalizedValues():
    UpdateStudentRequest {

    const values =
      this.form.getRawValue();

    return Object.fromEntries(

      Object.entries(values).map(

        ([field, value]) => {

          const normalized =
            value.trim();

          return [

            field,

            REQUIRED_FIELDS.has(field)

              ? normalized

              : normalized || null,

          ];

        },

      ),

    ) as UpdateStudentRequest;

  }


  // =====================================
  // BUILD ONLY CHANGED FIELDS
  // =====================================

  private buildChanges():
    UpdateStudentRequest {

    const original =
      this.originalValues();

    if (!original) {

      return {};

    }

    const current =
      this.normalizedValues();

    return Object.fromEntries(

      Object.entries(current).filter(

        ([field, value]) =>

          value !== original[
            field as keyof UpdateStudentRequest
          ],

      ),

    ) as UpdateStudentRequest;

  }


  // =====================================
  // SAVE STUDENT INFORMATION
  // =====================================

  saveStudent(): void {

    const student =
      this.student();

    const identity =
      this.identity();


    if (

      !student ||

      !identity ||

      !this.canEdit() ||

      this.isArchived() ||

      this.loading() ||

      this.saving() ||

      this.requiresReload()

    ) {

      return;

    }


    this.submitted.set(true);

    this.saveError.set(null);

    this.successMessage.set(null);

    this.changedFields.set([]);


    if (this.form.invalid) {

      this.form.markAllAsTouched();

      this.saveError.set(

        'Please correct the highlighted fields.',

      );

      return;

    }


    const changes =
      this.buildChanges();


    if (!Object.keys(changes).length) {

      this.successMessage.set(

        'No changes were made.',

      );

      return;

    }


    const studentId =
      student.userId;

    const revision =
      this.reloadCounter();


    this.saving.set(true);

    let completed = false;


    const isCurrent = () =>

      this.identity() === identity &&

      this.canEdit() &&

      this.studentId() === studentId.toLowerCase() &&

      this.reloadCounter() === revision;


    this.saveSubscription = this.api

      .updateStudent(studentId, changes)

      .pipe(

        timeout(20000),

        finalize(() => {

          if (isCurrent()) {

            this.saving.set(false);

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

            response.data?.userId?.toLowerCase()
              !== studentId.toLowerCase() ||

            !Array.isArray(
              response.data.changedFields,
            )

          ) {

            this.requiresReload.set(true);

            this.saveError.set(

              'Update could not be confirmed. Reload the profile before trying again.',

            );

            return;

          }


          completed = true;

          this.changedFields.set(

            response.data.changedFields,

          );


          // Prevent saving against an old snapshot.

          this.requiresReload.set(true);


          this.successMessage.set(

            response.message ||

            'Student information updated successfully.',

          );

          this.form.markAsPristine();

          this.submitted.set(false);

        },

        error: error => {

          if (!isCurrent()) {

            return;

          }


          // Network failures may occur after
          // the database transaction commits.

          const status =
            error?.status;

          if (

            status === undefined ||

            status === 0 ||

            status >= 500

          ) {

            this.requiresReload.set(true);

            this.saveError.set(

              'Update could not be confirmed. Reload the student profile before retrying.',

            );

            return;

          }


          this.saveError.set(

            this.api.getErrorMessage(error),

          );

        },

        complete: () => {

          if (isCurrent() && !completed) {

            this.requiresReload.set(true);

          }

        },

      });

  }


  // =====================================
  // RELOAD PROFILE
  // =====================================

  reload(): void {

    if (

      this.saving() ||

      !this.canEdit()

    ) {

      return;

    }

    this.reloadCounter.update(

      value => value + 1,

    );

  }


  // =====================================
  // RESET UNSAVED CHANGES
  // =====================================

  resetChanges(): void {

    const student =
      this.student();

    if (

      !student ||

      this.saving() ||

      this.requiresReload()

    ) {

      return;

    }

    this.populateForm(student);

    this.saveError.set(null);

    this.successMessage.set(null);

    this.submitted.set(false);

    this.changedFields.set([]);

  }


  // =====================================
  // VALIDATION DISPLAY
  // =====================================

  isInvalid(field: string): boolean {

    const control =
      this.form.get(field);

    return !!control &&

      control.invalid &&

      (

        control.touched ||

        this.submitted()

      );

  }


  fieldError(field: string): string {

    const errors =
      this.form.get(field)?.errors;

    if (!errors) {

      return '';

    }

    if (errors['required']) {

      return 'This field is required.';

    }

    if (errors['maxlength']) {

      return `Maximum ${errors['maxlength'].requiredLength} characters allowed.`;

    }

    if (errors['pattern']) {

      return 'Use international phone format, for example +93700123456.';

    }

    if (errors['futureDate']) {

      return 'Date of birth cannot be in the future.';

    }

    if (errors['invalidDate']) {

      return 'Enter a valid date.';

    }

    if (errors['invalidTimezone']) {

      return 'Enter a valid timezone, for example Asia/Kabul.';

    }

    return 'Invalid value.';

  }

}