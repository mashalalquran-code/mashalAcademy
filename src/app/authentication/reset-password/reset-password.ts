import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  ValidatorFn,
} from '@angular/forms';

import {
  ActivatedRoute,
  Router,
  RouterLink,
} from '@angular/router';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import {
  AcademyAuthService,
} from '../../shared/services/academy-auth.service';

const passwordLengthValidator: ValidatorFn =
  control => {

    const length =
      Array.from(control.value ?? '').length;

    return length >= 15 && length <= 128

      ? null

      : { passwordLength: true };
  };

@Component({

  selector: 'app-reset-password',

  standalone: true,

  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
  ],

  templateUrl: './reset-password.html',

  styleUrl: './reset-password.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class ResetPassword implements OnInit {

  private readonly fb =
    inject(FormBuilder);

  private readonly auth =
    inject(AcademyAuthService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  // Reset token is kept only in memory.

  private resetToken: string | null = null;

  readonly isLoading = signal(false);

  readonly isSuccess = signal(false);

  readonly invalidLink = signal(false);

  readonly errorMessage = signal('');

  readonly showPassword = signal(false);

  readonly showConfirm = signal(false);

  readonly form = this.fb.nonNullable.group({

    newPassword: [
      '',
      [
        Validators.required,
        passwordLengthValidator,
      ],
    ],

    confirmPassword: [
      '',
      [
        Validators.required,
        passwordLengthValidator,
      ],
    ],

  });

  ngOnInit(): void {

    const fragment =
      this.route.snapshot.fragment ?? '';

    const params =
      new URLSearchParams(fragment);

    const token = params.get('token');

    // Remove token from the visible URL.

    if (fragment) {

      void this.router.navigate(

        [],

        {
          relativeTo: this.route,
          fragment: undefined,
          replaceUrl: true,
          preserveFragment: false,
        },

      );
    }

    // Validate the expected token format.

    if (
      !token ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)
    ) {

      this.invalidLink.set(true);

      return;
    }

    this.resetToken = token;
  }

  get passwordLength(): number {

    return Array.from(
      this.form.controls.newPassword.value,
    ).length;
  }

  get passwordsMatch(): boolean {

    const value = this.form.getRawValue();

    return !!value.newPassword &&

      value.newPassword ===
        value.confirmPassword;
  }

  get lengthProgress(): number {

    return Math.min(
      this.passwordLength / 20 * 100,
      100,
    );
  }

  submit(): void {

    if (
      this.isLoading() ||
      this.isSuccess() ||
      this.invalidLink() ||
      !this.resetToken
    ) {
      return;
    }

    this.form.markAllAsTouched();

    this.errorMessage.set('');

    if (this.form.invalid) return;

    if (!this.passwordsMatch) {

      this.errorMessage.set(
        'Passwords do not match.',
      );

      return;
    }

    const value =
      this.form.getRawValue();

    this.isLoading.set(true);

    this.auth.resetPassword({

      token: this.resetToken,

      newPassword: value.newPassword,

      confirmPassword: value.confirmPassword,

    }).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.isLoading.set(false);

      }),

    ).subscribe({

      next: () => {

        this.resetToken = null;

        this.form.reset();

        this.isSuccess.set(true);
      },

      error: (error: HttpErrorResponse) => {

        this.handleError(error);
      },

    });
  }

  private handleError(
    error: HttpErrorResponse,
  ): void {

    const message = error.error?.message;

    if (
      error.status === 400 &&
      message ===
        'Invalid or expired password reset link'
    ) {

      this.resetToken = null;

      this.form.reset();

      this.invalidLink.set(true);

      return;
    }

    switch (error.status) {

      case 400:

        this.errorMessage.set(

          typeof message === 'string'

            ? message

            : 'Please check your password information.',

        );

        break;

      case 429:

        this.errorMessage.set(
          'Too many attempts. Please try again later.',
        );

        break;

      case 0:

        this.errorMessage.set(
          'Unable to connect to the server.',
        );

        break;

      default:

        this.errorMessage.set(
          'Unable to reset your password. Please try again.',
        );
    }
  }
}