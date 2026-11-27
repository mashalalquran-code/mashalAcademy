import { CommonModule } from '@angular/common';

import {
  Component,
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
} from '../../../shared/services/academy-auth.service';

const passwordLengthValidator: ValidatorFn =
  control => {

    const length =
      Array.from(control.value ?? '').length;

    return length >= 15 && length <= 128
      ? null
      : { passwordLength: true };
  };

@Component({

  selector: 'app-change-password',

  standalone: true,

  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
  ],

  templateUrl: './change-password.html',

  styleUrl: './change-password.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class ChangePassword {

  private readonly fb =
    inject(FormBuilder);

  private readonly auth =
    inject(AcademyAuthService);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly isLoading = signal(false);

  readonly errorMessage = signal('');

  readonly showCurrent = signal(false);

  readonly showNew = signal(false);

  readonly showConfirm = signal(false);

  readonly form = this.fb.nonNullable.group({

    currentPassword: [

      '',

      [
        Validators.required,
      ],

    ],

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

  get passwordDifferent(): boolean {

    const value = this.form.getRawValue();

    return !!value.newPassword &&

      value.newPassword !==
        value.currentPassword;
  }

  get lengthProgress(): number {

    return Math.min(
      this.passwordLength / 20 * 100,
      100,
    );
  }

  submit(): void {

    if (this.isLoading()) return;

    this.form.markAllAsTouched();

    this.errorMessage.set('');

    if (this.form.invalid) return;

    if (!this.passwordsMatch) {

      this.errorMessage.set(
        'New passwords do not match.',
      );

      return;
    }

    if (!this.passwordDifferent) {

      this.errorMessage.set(
        'New password must be different from current password.',
      );

      return;
    }

    this.isLoading.set(true);

    this.auth.changePassword(

      this.form.getRawValue(),

    ).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.isLoading.set(false);

      }),

    ).subscribe({

      next: () => {

        this.form.reset();

        localStorage.removeItem(
          'selectedItem',
        );

        void this.router.navigateByUrl(

          '/auth/login',

          {
            replaceUrl: true,
          },

        );
      },

      error: (error: HttpErrorResponse) => {

        this.handleError(error);
      },

    });
  }

  private handleError(
    error: HttpErrorResponse,
  ): void {

    switch (error.status) {

      case 400:

        const message =
          error.error?.message;

        this.errorMessage.set(

          typeof message === 'string'

            ? message

            : 'Please check your password information.',

        );

        break;

      case 401:

        this.errorMessage.set(
          'Your session is no longer valid. Please sign in again.',
        );

        break;

      case 409:

        this.errorMessage.set(
          'Your account credentials have changed. Please sign in again.',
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
          'Unable to change password. Please try again.',
        );
    }
  }
}