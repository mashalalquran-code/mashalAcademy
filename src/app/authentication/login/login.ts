import { DOCUMENT } from '@angular/common';

import {
  Component,
  inject,
  signal,
  OnInit,
  OnDestroy,
  DestroyRef,
} from '@angular/core';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import {
  HttpErrorResponse,
} from '@angular/common/http';

import {
  Router,
  RouterModule,
} from '@angular/router';

import { finalize } from 'rxjs';

import {
  NgParticlesService,
  NgxParticlesModule,
} from '@tsparticles/angular';

import type {
  Engine,
} from '@tsparticles/engine';

import { loadFull } from 'tsparticles';

import {
  AcademyAuthService,
} from '../../shared/services/academy-auth.service';

import {
  DASHBOARD_ROUTES,
} from '../../shared/constants/dashboard-routes';

@Component({
  selector: 'app-login',

  standalone: true,

  imports: [
    RouterModule,
    ReactiveFormsModule,
    NgxParticlesModule,
  ],

  templateUrl: './login.html',

  styleUrl: './login.scss',
})
export class Login implements OnInit, OnDestroy {

  private readonly document = inject(DOCUMENT);

  private readonly router = inject(Router);

  private readonly formBuilder = inject(FormBuilder);

  private readonly destroyRef = inject(DestroyRef);

  private readonly particlesService =
    inject(NgParticlesService);

  readonly authService =
    inject(AcademyAuthService);

  readonly isLoading = signal(false);

  readonly errorMessage = signal('');

  readonly showPassword = signal(false);

  readonly id = 'tsparticles';

  readonly loginForm = this.formBuilder.nonNullable.group({

    identifier: [
      '',
      [
        Validators.required,
        Validators.maxLength(254),
      ],
    ],

    password: [
      '',
      [
        Validators.required,
        Validators.maxLength(128),
      ],
    ],

  });

  readonly particlesOptions: any = {
    particles: {
      number: {
        value: 80,
      },

      color: {
        value: '#d1d9e0',
      },

      shape: {
        type: 'circle',
      },

      opacity: {
        value: 0.15,
      },

      size: {
        value: 2,
      },

      links: {
        enable: true,
        distance: 150,
        color: '#d1d9e0',
        opacity: 0.4,
        width: 1,
      },

      move: {
        enable: true,
        speed: 2,
      },
    },

    detectRetina: true,
  };

  ngOnInit(): void {

    this.document.body.classList.add(
      'authentication-background',
    );

    this.particlesService.init(
      async (engine: Engine) => {
        await loadFull(engine);
      },
    );

    this.loginForm.valueChanges.pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.errorMessage.set('');
    });
  }

  ngOnDestroy(): void {

    this.document.body.classList.remove(
      'authentication-background',
    );
  }

  togglePassword(): void {

    this.showPassword.update(
      value => !value,
    );
  }

  submit(): void {

    if (this.isLoading()) {
      return;
    }

    this.errorMessage.set('');

    if (this.loginForm.invalid) {

      this.loginForm.markAllAsTouched();

      return;
    }

    const credentials =
      this.loginForm.getRawValue();

    this.isLoading.set(true);

    this.authService.login({
      identifier:
        credentials.identifier.trim(),

      password: credentials.password,

    }).pipe(

      takeUntilDestroyed(this.destroyRef),

      finalize(() =>
        this.isLoading.set(false),
      ),

    ).subscribe({

      next: response => {

        this.loginForm.controls.password.reset();

        const dashboard =
          DASHBOARD_ROUTES[response.user.role];

        if (!dashboard) {
          this.errorMessage.set(
            'No dashboard assigned to your account.',
          );

          return;
        }

        void this.router.navigateByUrl(
          dashboard,
          {
            replaceUrl: true,
          },
        );
      },

      error: (error: HttpErrorResponse) => {

        this.handleLoginError(error);
      },

    });
  }

  private handleLoginError(
    error: HttpErrorResponse,
  ): void {

    switch (error.status) {

      case 0:
        this.errorMessage.set(
          'Unable to connect to the server.',
        );
        break;

      case 400:
        this.errorMessage.set(
          'Please enter valid login details.',
        );
        break;

      case 401:
        this.errorMessage.set(
          'Invalid email, username or password.',
        );
        break;

      case 403:
        this.errorMessage.set(
          'Your login request was rejected.',
        );
        break;

      case 429:
        this.errorMessage.set(
          'Too many login attempts. Please try again later.',
        );
        break;
        case 503:

        this.errorMessage.set(
          'The authentication service is temporarily unavailable.',
        );

  break;

      default:
        this.errorMessage.set(
          'Something went wrong. Please try again.',
        );
    }
  }
}