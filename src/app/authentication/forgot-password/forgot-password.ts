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
} from '@angular/forms';

import {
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

@Component({

  selector: 'app-forgot-password',

  standalone: true,

  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
  ],

  templateUrl: './forgot-password.html',

  styleUrl: './forgot-password.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class ForgotPassword {

  private readonly fb =
    inject(FormBuilder);

  private readonly auth =
    inject(AcademyAuthService);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly isLoading = signal(false);

  readonly isSubmitted = signal(false);

  readonly errorMessage = signal('');

  readonly submittedEmail = signal('');

  readonly form = this.fb.nonNullable.group({

    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(254),
      ],
    ],

  });

  submit(): void {

    if (
      this.isLoading() ||
      this.isSubmitted()
    ) {
      return;
    }

    this.form.markAllAsTouched();

    this.errorMessage.set('');

    if (this.form.invalid) {
      return;
    }

    const email = this.form.controls.email.value
      .trim()
      .toLowerCase();

    this.isLoading.set(true);

    this.auth.forgotPassword({
      email,
    }).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {
        this.isLoading.set(false);
      }),

    ).subscribe({

      next: () => {

        this.submittedEmail.set(email);

        this.isSubmitted.set(true);

        this.form.reset();
      },

      error: (error: HttpErrorResponse) => {

        this.handleError(error);
      },

    });
  }

  useAnotherEmail(): void {

    if (this.isLoading()) return;

    this.isSubmitted.set(false);

    this.submittedEmail.set('');

    this.errorMessage.set('');

    this.form.reset();
  }

  private handleError(
    error: HttpErrorResponse,
  ): void {

    switch (error.status) {

      case 400:

        this.errorMessage.set(
          'Please enter a valid email address.',
        );

        break;

      case 429:

        this.errorMessage.set(
          'Too many requests. Please try again later.',
        );

        break;

      case 0:

        this.errorMessage.set(
          'Unable to connect to the server.',
        );

        break;

      default:

        this.errorMessage.set(
          'Unable to process your request. Please try again.',
        );
    }
  }
}