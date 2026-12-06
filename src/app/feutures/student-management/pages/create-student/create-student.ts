import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  OnInit,
  inject,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import type {
  ValidationErrors,
} from '@angular/forms';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import {
  finalize,
} from 'rxjs';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  PermissionService,
} from '../../../../shared/authorization/services/permission.service';

import {
  PERMISSIONS,
} from '../../../../shared/authorization/constants/permissions.constants';

import {
  AcademyAuthService,
} from '../../../../shared/services/academy-auth.service';

import {
  StudentRegistrationService,
} from '../../services/student-registration.service';

import type {
  CreateStudentRequest,
  RegisteredStudent,
  StudentRegistrationLookups,
  RegistrationDefaults,
  StudentInvitationStatus,
} from '../../models/student-registration.model';


// =====================================
// VALIDATION CONSTANTS
// =====================================

const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;

const USERNAME_PATTERN =
  /^[a-z0-9][a-z0-9.-]*$/i;


// =====================================
// REQUIRED TEXT VALIDATOR
// =====================================

function requiredText(
  control: AbstractControl,
): ValidationErrors | null {

  return typeof control.value === 'string' &&
    control.value.trim().length > 0

    ? null

    : { required: true };

}


// =====================================
// DATE OF BIRTH VALIDATOR
// =====================================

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

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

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


// =====================================
// EMERGENCY CONTACT VALIDATOR
// =====================================

function emergencyContactValidator(
  control: AbstractControl,
): ValidationErrors | null {

  const name =
    control.get('emergencyContactName')
      ?.value?.trim() ?? '';

  const phone =
    control.get('emergencyContactPhone')
      ?.value?.trim() ?? '';

  const relationship =
    control.get('emergencyRelationship')
      ?.value?.trim() ?? '';

  const hasInformation =
    !!(name || phone || relationship);

  if (!hasInformation) {
    return null;
  }

  return name && phone && relationship

    ? null

    : { incompleteEmergencyContact: true };

}


// =====================================
// ADDRESS VALIDATOR
// =====================================

function addressValidator(
  control: AbstractControl,
): ValidationErrors | null {

  const fields = [
    'country',
    'state',
    'city',
    'zipcode',
    'addressLine',
  ];

  const hasAddress = fields.some(field =>

    !!control.get(field)?.value?.trim(),

  );

  if (!hasAddress) {
    return null;
  }

  const country =
    control.get('country')?.value?.trim();

  return country

    ? null

    : { countryRequired: true };

}


// =====================================
// COMPONENT
// =====================================

@Component({

  selector: 'app-create-student',

  standalone: true,

  imports: [
    ReactiveFormsModule,
  ],

  templateUrl: './create-student.html',

   styleUrls: [
    './create-student.scss',
    '../../styles/student-theme.scss',
  ],

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class CreateStudent implements OnInit {

  // =====================================
  // DEPENDENCY INJECTION
  // =====================================

  private readonly fb =
    inject(FormBuilder).nonNullable;

  private readonly api =
    inject(StudentRegistrationService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly auth =
    inject(AcademyAuthService);

  readonly permissionService =
    inject(PermissionService);


  // =====================================
  // COMPONENT STATE
  // =====================================

  readonly loadingLookups =
    signal(false);

  readonly submitting =
    signal(false);

  readonly sendingInvitation =
    signal(false);

  readonly checkingInvitation =
    signal(false);

  readonly submitted =
    signal(false);

  readonly errorMessages =
    signal<string[]>([]);

  readonly lookupError =
    signal<string | null>(null);

  readonly successMessage =
    signal<string | null>(null);

  readonly registeredStudent =
    signal<RegisteredStudent | null>(null);

  readonly invitationStatus =
    signal<StudentInvitationStatus | null>(null);

  readonly invitationSubmitted =
    signal(false);

  readonly invitationExpiry =
    signal<string | null>(null);

  readonly lookups =
    signal<StudentRegistrationLookups>({

      accountTypes: [],
      genders: [],
      studentStatuses: [],

    });

  private readonly defaults =
    signal<RegistrationDefaults>({

      accountType: 'individual',
      studentStatus: 'pending',
      preferredLanguage: 'ps',
      timezone: 'Asia/Kabul',

    });

  private requestGeneration = 0;


  // =====================================
  // PERMISSIONS
  // =====================================

  readonly canCreate = computed(() =>

    this.permissionService.hasAllPermissions([

      PERMISSIONS.STUDENTS.CREATE,

      PERMISSIONS.ACCOUNTS.CREATE,

      PERMISSIONS.LOOKUPS.READ,

    ]),

  );

  readonly canInvite = computed(() =>

    this.permissionService.hasPermission(

      PERMISSIONS.STUDENTS.INVITE,

    ),

  );

  readonly canRead = computed(() =>

    this.permissionService.hasPermission(

      PERMISSIONS.STUDENTS.READ,

    ),

  );


  // =====================================
  // SUPPORTED OPTIONS
  // =====================================

  readonly languages = [

    { code: 'ps', name: 'Pashto — پښتو' },

    { code: 'fa', name: 'Dari — دری' },

    { code: 'en', name: 'English' },

    { code: 'ar', name: 'Arabic — العربية' },

  ];

  readonly timezones = this.getTimezones();

  readonly addressTypes = [

    { code: 'home', name: 'Home' },

    { code: 'billing', name: 'Billing' },

    { code: 'other', name: 'Other' },

  ];

  readonly today =
    new Date().toISOString().slice(0, 10);


  // =====================================
  // STUDENT REGISTRATION FORM
  // =====================================

  readonly form = this.fb.group({

    account: this.fb.group({

      accountType: [
        'individual',
        Validators.required,
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.maxLength(254),
        ],
      ],

      username: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(50),
          Validators.pattern(USERNAME_PATTERN),
        ],
      ],

      notes: [
        '',
        Validators.maxLength(1000),
      ],

    }),


    // PERSONAL INFORMATION

    personal: this.fb.group({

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
        Validators.required,
      ],

    }),


    // EDUCATION INFORMATION

    education: this.fb.group({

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

    }),


    // ADDRESS INFORMATION

    address: this.fb.group({

      kind: [
        'home',
        Validators.required,
      ],

      country: [
        '',
        Validators.maxLength(100),
      ],

      state: [
        '',
        Validators.maxLength(100),
      ],

      city: [
        '',
        Validators.maxLength(100),
      ],

      zipcode: [
        '',
        Validators.maxLength(20),
      ],

      addressLine: [
        '',
        Validators.maxLength(1000),
      ],

    }, {

      validators: addressValidator,

    }),

  });


  // =====================================
  // SESSION PROTECTION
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

  private previousIdentity =
    this.identity();

  constructor() {

    effect(() => {

      const identity = this.identity();

      if (identity === this.previousIdentity) {
        return;
      }

      this.previousIdentity = identity;

      untracked(() => {

        ++this.requestGeneration;

        this.form.reset();

        this.registeredStudent.set(null);

        this.invitationStatus.set(null);

        this.invitationSubmitted.set(false);

        this.invitationExpiry.set(null);

        this.successMessage.set(null);

        this.errorMessages.set([]);

        this.lookups.set({
          accountTypes: [],
          genders: [],
          studentStatuses: [],
        });

        this.submitted.set(false);

        this.submitting.set(false);

        this.sendingInvitation.set(false);

        this.checkingInvitation.set(false);

        this.loadingLookups.set(false);

        this.lookupError.set(null);

        if (identity && this.canCreate()) {
          this.loadLookups();
        }

      });

    });

  }


  // =====================================
  // COMPONENT INITIALIZATION
  // =====================================

  ngOnInit(): void {

    this.loadLookups();

  }


  // =====================================
  // LOAD DATABASE LOOKUPS
  // =====================================

  loadLookups(): void {

    if (
      this.loadingLookups() ||
      !this.canCreate()
    ) {
      return;
    }

    const generation =
      this.requestGeneration;

    const identity =
      this.identity();

    this.loadingLookups.set(true);

    this.lookupError.set(null);

    this.api.getLookups()

      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          if (this.isCurrent(generation, identity)) {

            this.loadingLookups.set(false);

          }

        }),

      )

      .subscribe({

        next: response => {

          if (!this.isCurrent(generation, identity)) {
            return;
          }

          if (
            !response.success ||
            !response.data?.accountTypes?.length ||
            !response.data?.genders?.length
          ) {

            this.lookupError.set(
              'Registration lookups are unavailable.',
            );

            return;

          }

          this.lookups.set(response.data);

          if (response.defaults) {

            this.defaults.set(response.defaults);

            this.form.patchValue({

              account: {

                accountType:
                  response.defaults.accountType,

              },

              personal: {

                preferredLanguage:
                  response.defaults.preferredLanguage,

                timezone:
                  response.defaults.timezone,

              },

            });

          }

        },

        error: () => {

          if (this.isCurrent(generation, identity)) {

            this.lookupError.set(
              'Unable to load registration options. Please retry.',
            );

          }

        },

      });

  }


  // =====================================
  // REGISTER STUDENT
  // =====================================

  createStudent(): void {

    if (

      this.submitting() ||

      this.registeredStudent() ||

      this.loadingLookups() ||

      this.lookupError() ||

      !this.lookups().accountTypes.length ||

      !this.lookups().genders.length ||

      !this.canCreate()

    ) {
      return;
    }

    this.submitted.set(true);

    this.errorMessages.set([]);

    this.successMessage.set(null);

    this.normalizeForm();

    if (this.form.invalid) {

      this.form.markAllAsTouched();

      this.errorMessages.set([

        'Please correct the highlighted fields.',

      ]);

      return;

    }

    const payload =
      this.buildPayload();

    const generation =
      this.requestGeneration;

    const identity =
      this.identity();

    this.submitting.set(true);

    this.api.createStudent(payload)

      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          if (this.isCurrent(generation, identity)) {

            this.submitting.set(false);

          }

        }),

      )

      .subscribe({

        next: response => {

          if (!this.isCurrent(generation, identity)) {
            return;
          }

          if (!response.success || !response.data?.userId) {

            this.errorMessages.set([

              'Registration could not be confirmed. Verify the student record before retrying.',

            ]);

            return;

          }

          this.registeredStudent.set(
            response.data,
          );

          this.successMessage.set(
            response.message,
          );

        },

        error: error => {

          if (this.isCurrent(generation, identity)) {

            this.errorMessages.set(
              this.getErrorMessages(error, true),
            );

          }

        },

      });

  }


  // =====================================
  // SEND STUDENT INVITATION
  // =====================================

  sendInvitation(): void {

    const student =
      this.registeredStudent();

    if (

      !student ||

      !this.canInvite() ||

      this.sendingInvitation() ||

      this.invitationStatus()?.status === 'used'

    ) {
      return;
    }

    const generation =
      this.requestGeneration;

    const identity =
      this.identity();

    this.sendingInvitation.set(true);

    this.errorMessages.set([]);

    this.successMessage.set(null);

    this.api.sendInvitation(student.userId)

      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          if (this.isCurrent(generation, identity)) {

            this.sendingInvitation.set(false);

          }

        }),

      )

      .subscribe({

        next: response => {

          if (!this.isCurrent(generation, identity)) {
            return;
          }

          if (!response.success) {

            this.errorMessages.set([
              'Invitation delivery could not be confirmed.',
            ]);

            return;

          }

          this.invitationSubmitted.set(true);

          this.invitationExpiry.set(
            response.data.expiresAt,
          );

          this.successMessage.set(
            response.message,
          );

          if (this.canRead()) {
            this.refreshInvitationStatus();
          }

        },

        error: error => {

          if (this.isCurrent(generation, identity)) {

            this.errorMessages.set(
              this.getErrorMessages(error),
            );

          }

        },

      });

  }


  // =====================================
  // REFRESH INVITATION STATUS
  // =====================================

  refreshInvitationStatus(): void {

    const student =
      this.registeredStudent();

    if (

      !student ||

      !this.canRead() ||

      this.checkingInvitation()

    ) {
      return;
    }

    const generation =
      this.requestGeneration;

    const identity =
      this.identity();

    this.checkingInvitation.set(true);

    this.api.getInvitationStatus(student.userId)

      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          if (this.isCurrent(generation, identity)) {

            this.checkingInvitation.set(false);

          }

        }),

      )

      .subscribe({

        next: response => {

          if (
            this.isCurrent(generation, identity) &&
            response.success
          ) {

            this.invitationStatus.set(
              response.data,
            );

          }

        },

        error: error => {

          if (this.isCurrent(generation, identity)) {

            this.errorMessages.set(
              this.getErrorMessages(error),
            );

          }

        },

      });

  }


  // =====================================
  // NORMALIZE FORM VALUES
  // =====================================

  private normalizeForm(): void {

    const value =
      this.form.getRawValue();

    this.form.patchValue({

      account: {

        email:
          value.account.email.trim().toLowerCase(),

        username:
          value.account.username.trim().toLowerCase(),

      },

      personal: {

        firstName:
          value.personal.firstName.trim(),

        lastName:
          value.personal.lastName.trim(),

        fatherName:
          value.personal.fatherName.trim(),

        phone:
          value.personal.phone.trim(),

      },

      education: {

        emergencyContactName:
          value.education.emergencyContactName.trim(),

        emergencyContactPhone:
          value.education.emergencyContactPhone.trim(),

        emergencyRelationship:
          value.education.emergencyRelationship.trim(),

      },

      address: {

        country:
          value.address.country.trim(),

      },

    });

  }


  // =====================================
  // BUILD BACKEND PAYLOAD
  // =====================================

  private buildPayload(): CreateStudentRequest {

    const value =
      this.form.getRawValue();

    const payload: CreateStudentRequest = {

      account: {

        accountType: value.account.accountType,

        email: value.account.email,

        username: value.account.username,

        ...this.optionalText({

          notes: value.account.notes,

        }),

      },

      personal: {

        firstName: value.personal.firstName,

        gender: value.personal.gender,

        preferredLanguage:
          value.personal.preferredLanguage,

        timezone:
          value.personal.timezone,

        ...this.optionalText({

          lastName: value.personal.lastName,

          fatherName: value.personal.fatherName,

          dateOfBirth: value.personal.dateOfBirth,

          phone: value.personal.phone,

        }),

      },

    };


    const education =
      this.optionalText(value.education);

    if (Object.keys(education).length) {

      payload.education = education;

    }


    const address =
      this.optionalText({

        country: value.address.country,

        state: value.address.state,

        city: value.address.city,

        zipcode: value.address.zipcode,

        addressLine: value.address.addressLine,

      });

    if (value.address.country.trim()) {

      payload.address = {

        ...address,

        kind: value.address.kind,

        country: value.address.country.trim(),

      };

    }

    return payload;

  }


  // =====================================
  // REMOVE EMPTY OPTIONAL VALUES
  // =====================================

  private optionalText<T extends Record<string, string>>(

    values: T,

  ): Partial<T> {

    return Object.fromEntries(

      Object.entries(values)

        .map(([key, value]) => [

          key,

          value.trim(),

        ])

        .filter(([, value]) => value.length > 0),

    ) as Partial<T>;

  }


  // =====================================
  // FIELD VALIDATION DISPLAY
  // =====================================

  isInvalid(path: string): boolean {

    const control =
      this.form.get(path);

    return !!control &&

      control.invalid &&

      (control.touched || this.submitted());

  }


  fieldError(path: string): string {

    const errors =
      this.form.get(path)?.errors;

    if (!errors) {
      return '';
    }

    if (errors['required']) {
      return 'This field is required.';
    }

    if (errors['email']) {
      return 'Enter a valid email address.';
    }

    if (errors['minlength']) {
      return `Minimum ${errors['minlength'].requiredLength} characters required.`;
    }

    if (errors['maxlength']) {
      return `Maximum ${errors['maxlength'].requiredLength} characters allowed.`;
    }

    if (errors['pattern']) {

      return path.toLowerCase().includes('phone')

        ? 'Use international format, for example +93700123456.'

        : 'Enter a valid value.';

    }

    if (errors['futureDate']) {
      return 'Date of birth cannot be in the future.';
    }

    if (errors['invalidDate']) {
      return 'Enter a valid date.';
    }

    return 'Invalid value.';

  }


  // =====================================
  // BACKEND ERROR HANDLING
  // =====================================

  private getErrorMessages(

    error: unknown,

    registration = false,

  ): string[] {

    if (!(error instanceof HttpErrorResponse)) {

      return ['An unexpected error occurred.'];

    }

    if (error.status === 0 || error.status >= 500) {

      return registration

        ? [
            'Registration could not be confirmed. Check the database before submitting again.',
          ]

        : [
            'The service is temporarily unavailable. Please try again later.',
          ];

    }

    if (error.status === 401) {

      return [
        'Your session has expired. Please login again.',
      ];

    }

    if (error.status === 403) {

      return [
        'You do not have permission to perform this operation.',
      ];

    }

    if (error.status === 429) {

      return [
        'Too many requests. Please wait before trying again.',
      ];

    }

    const message = error.error?.message;

    if (Array.isArray(message)) {

      return message.filter(

        item => typeof item === 'string',

      );

    }

    if (typeof message === 'string') {

      return [message];

    }

    return ['The request could not be completed.'];

  }


  // =====================================
  // SESSION REQUEST VALIDATION
  // =====================================

  private isCurrent(

    generation: number,

    identity: string | null,

  ): boolean {

    return generation === this.requestGeneration &&

      identity !== null &&

      identity === this.identity();

  }


  // =====================================
  // TIMEZONE OPTIONS
  // =====================================

  private getTimezones(): string[] {

    const fallback = [

      'UTC',

      'Asia/Kabul',

      'Asia/Karachi',

      'Asia/Tehran',

      'Asia/Dubai',

      'Asia/Riyadh',

      'Europe/Amsterdam',

      'Europe/London',

      'America/New_York',

    ];

    const intl = Intl as typeof Intl & {

      supportedValuesOf?:
        (key: 'timeZone') => string[];

    };

    const supported =
      intl.supportedValuesOf?.('timeZone') ?? [];

    return Array.from(

      new Set([...fallback, ...supported]),

    ).sort();

  }


  // =====================================
  // RESET FORM
  // =====================================

  resetForm(): void {

    if (

      this.submitting() ||

      this.sendingInvitation() ||

      this.checkingInvitation() ||

      this.loadingLookups()

    ) {
      return;
    }

    ++this.requestGeneration;

    this.form.reset();

    const defaults =
      this.defaults();

    this.form.patchValue({

      account: {

        accountType: defaults.accountType,

      },

      personal: {

        preferredLanguage:
          defaults.preferredLanguage,

        timezone:
          defaults.timezone,

      },

    });

    this.submitted.set(false);

    this.errorMessages.set([]);

    this.successMessage.set(null);

    this.registeredStudent.set(null);

    this.invitationStatus.set(null);

    this.invitationSubmitted.set(false);

    this.invitationExpiry.set(null);

  }

}