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

type VerificationState =
  'ready' |
  'verifying' |
  'success' |
  'invalid';

@Component({

  selector: 'app-verify-email',

  standalone: true,

  imports: [
    CommonModule,
    RouterLink,
  ],

  templateUrl: './verify-email.html',

  styleUrl: './verify-email.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class VerifyEmail implements OnInit {

  private readonly auth =
    inject(AcademyAuthService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  private verificationToken: string | null = null;

  readonly state =
    signal<VerificationState>('ready');

  readonly errorMessage = signal('');

  readonly verifiedAt =
    signal<string | null>(null);

  readonly isAuthenticated =
    this.auth.isAuthenticated;

  ngOnInit(): void {

    const fragment =
      this.route.snapshot.fragment ?? '';

    const token =
      new URLSearchParams(fragment).get('token');

    // Remove verification token from the URL.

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

    // Validate token format.

    if (
      !token ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)
    ) {

      this.state.set('invalid');

      return;
    }

    // Keep token only in memory.

    this.verificationToken = token;
  }

  verifyEmail(): void {

    if (
      this.state() !== 'ready' ||
      !this.verificationToken
    ) {
      return;
    }

    this.state.set('verifying');

    this.errorMessage.set('');

    this.auth.verifyEmail({

      token: this.verificationToken,

    }).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        if (this.state() === 'verifying') {

          this.state.set('ready');

        }
      }),

    ).subscribe({

      next: response => {

        this.verificationToken = null;

        this.verifiedAt.set(
          response.emailVerifiedAt,
        );

        this.state.set('success');
      },

      error: (error: HttpErrorResponse) => {

        this.handleError(error);
      },

    });
  }

  private handleError(
    error: HttpErrorResponse,
  ): void {

    if (error.status === 400) {

      this.verificationToken = null;

      this.state.set('invalid');

      return;
    }

    this.state.set('ready');

    switch (error.status) {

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
          'Unable to verify your email. Please try again.',
        );
    }
  }
}