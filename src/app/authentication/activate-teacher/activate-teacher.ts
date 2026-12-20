import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  inject,
  signal,
  OnInit,
} from '@angular/core';

import {
  Location,
} from '@angular/common';

import {
  HttpClient,
  HttpErrorResponse,
} from '@angular/common/http';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';

import {
  ActivatedRoute,
  RouterLink,
} from '@angular/router';

import {
  finalize,
} from 'rxjs';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  environment,
} from '../../../environments/environment';


// =====================================
// ACTIVATION RESPONSE
// =====================================

interface ActivationResponse {

  success: boolean;

  message: string;

}


// =====================================
// PASSWORD MATCH VALIDATOR
// =====================================

function passwordMatchValidator(

  control: AbstractControl,

): ValidationErrors | null {

  const password =
    control.get('password')?.value;

  const confirmPassword =
    control.get('confirmPassword')?.value;

  return password === confirmPassword

    ? null

    : { passwordMismatch: true };

}


// =====================================
// COMPONENT
// =====================================

@Component({

  selector: 'app-activate-teacher',

  standalone: true,

  imports: [

    ReactiveFormsModule,

    RouterLink,

  ],

  templateUrl: './activate-teacher.html',

  styleUrl: './activate-teacher.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class ActivateTeacher implements OnInit {

  // =====================================
  // DEPENDENCIES
  // =====================================

  private readonly http =
    inject(HttpClient);

  private readonly route =
    inject(ActivatedRoute);

  private readonly location =
    inject(Location);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly fb =
    inject(FormBuilder).nonNullable;

  private readonly api =
    environment.apiUrl.replace(/\/+$/, '');


  // =====================================
  // PRIVATE INVITATION TOKEN
  // =====================================

  private token: string | null = null;


  // =====================================
  // COMPONENT STATE
  // =====================================

  readonly validInvitation =
    signal(false);

  readonly submitting =
    signal(false);

  readonly activated =
    signal(false);

  readonly submitted =
    signal(false);

  readonly showPassword =
    signal(false);

  readonly showConfirmPassword =
    signal(false);

  readonly errorMessages =
    signal<string[]>([]);

  readonly successMessage =
    signal<string | null>(null);


  // =====================================
  // ACTIVATION FORM
  // =====================================

  readonly form = this.fb.group({

    password: [

      '',

      [

        Validators.required,

        Validators.minLength(12),

        Validators.maxLength(128),

        Validators.pattern(/\S/),

      ],

    ],

    confirmPassword: [

      '',

      Validators.required,

    ],

  }, {

    validators: passwordMatchValidator,

  });


  // =====================================
  // INITIALIZATION
  // =====================================

  ngOnInit(): void {

    const fragment =
      this.route.snapshot.fragment ?? '';

    const params =
      new URLSearchParams(fragment);

    const token =
      params.get('token');

    // Remove sensitive token from address bar.

    this.location.replaceState(
      '/auth/activate-teacher',
    );

    // Validate invitation token format.

    if (

      params.getAll('token').length !== 1 ||
      Array.from(params.keys()).length !== 1 ||
      !token ||

      !/^[A-Za-z0-9_-]{86}$/.test(token)

    ) {

      this.validInvitation.set(false);

      this.errorMessages.set([

        'This invitation link is invalid or incomplete. Please open the original invitation email.',

      ]);

      return;

    }

    // Keep token only in memory.

    this.token = token;

    this.validInvitation.set(true);

  }


  // =====================================
  // ACTIVATE STUDENT ACCOUNT
  // =====================================

  activateAccount(): void {

    if (

      !this.token ||

      !this.validInvitation() ||

      this.submitting() ||

      this.activated()

    ) {

      return;

    }

    this.submitted.set(true);

    this.errorMessages.set([]);

    if (this.form.invalid) {

      this.form.markAllAsTouched();

      return;

    }

    const password =
      this.form.controls.password.value;

    this.submitting.set(true);

    this.http.post<ActivationResponse>(

      `${this.api}/auth/teacher/activate`,

      {

        token: this.token,

        password,

      },

    )

    .pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.submitting.set(false);

      }),

    )

    .subscribe({

      next: response => {

        if (!response.success) {

          this.errorMessages.set([

            'Account activation could not be confirmed.',

          ]);

          return;

        }

        // Remove sensitive values from memory.

        this.token = null;

        this.form.reset();

        this.validInvitation.set(false);

        this.activated.set(true);

        this.successMessage.set(

          response.message ||

          'Your teacher portal is active. Teaching remains pending HR approval.',

        );

      },

      error: error => {

        this.handleError(error);

      },

    });

  }


  // =====================================
  // PASSWORD VISIBILITY
  // =====================================

  togglePassword(): void {

    this.showPassword.update(
      value => !value,
    );

  }

  toggleConfirmPassword(): void {

    this.showConfirmPassword.update(
      value => !value,
    );

  }


  // =====================================
  // FIELD VALIDATION
  // =====================================

  isInvalid(

    field: 'password' | 'confirmPassword',

  ): boolean {

    const control =
      this.form.controls[field];

    return control.invalid &&

      (

        control.touched ||

        this.submitted()

      );

  }


  // =====================================
  // ERROR HANDLING
  // =====================================

  private handleError(
    error: unknown,
  ): void {

    if (!(error instanceof HttpErrorResponse)) {

      this.errorMessages.set([

        'An unexpected error occurred.',

      ]);

      return;

    }

    if (error.status === 429) {

      this.errorMessages.set([

        'Too many requests. Please wait before trying again.',

      ]);

      return;

    }

    if (error.status === 0 || error.status >= 500) {

      this.errorMessages.set([

        'Activation could not be confirmed. Try signing in or retry when the service is available.',

      ]);

      return;

    }

    const message = error.error?.message;

    if (

      error.status === 400 &&

      message === 'Invalid or expired invitation'

    ) {

      this.token = null;

      this.form.reset();

      this.validInvitation.set(false);

      this.errorMessages.set([

        'This invitation has expired, has already been used, or is no longer valid. Please request a new invitation from the academy if your account is not active.',

      ]);

      return;

    }

    if (Array.isArray(message)) {

      this.errorMessages.set(

        message.filter(

          item => typeof item === 'string',

        ),

      );

      return;

    }

    if (typeof message === 'string') {

      this.errorMessages.set([message]);

      return;

    }

    this.errorMessages.set([

      'Unable to activate your account.',

    ]);

  }

}