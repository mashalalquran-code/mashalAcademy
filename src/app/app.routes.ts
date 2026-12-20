import { Routes } from '@angular/router';

import {
  content,
} from './shared/routes/content.routes';

import {
  authen,
} from './shared/routes/auth.routes';

import {
  ContentLayout,
} from './shared/layouts/content-layout/content-layout';

import {
  AuthenticationLayout,
} from './shared/layouts/authentication-layout/authentication-layout';

import {
  authGuard,
  authChildGuard,
} from './shared/guards/auth.guard';

import {
  guestGuard,
} from './shared/guards/guest.guard';


export const routes: Routes = [

  // =====================================
  // LANDING PAGE
  // =====================================

  {
    path: '',
    pathMatch: 'full',

    loadComponent: () =>

      import('./components/landing/landing')

        .then(m => m.Landing),
  },


  // =====================================
  // LOGIN
  // =====================================

  {
    path: 'auth/login',

    canActivate: [guestGuard],

    loadComponent: () =>

      import('./authentication/login/login')

        .then(m => m.Login),

    title: 'Mashalify - Login',
  },


  // =====================================
  // FORGOT PASSWORD
  // =====================================

  {
    path: 'auth/forgot-password',

    loadComponent: () =>

      import(

        './authentication/forgot-password/forgot-password'

      ).then(m => m.ForgotPassword),

    title: 'Mashalify - Forgot Password',
  },


  // =====================================
  // VERIFY EMAIL
  // =====================================

  {
    path: 'auth/verify-email',

    loadComponent: () =>

      import(

        './authentication/verify-email/verify-email'

      ).then(m => m.VerifyEmail),

    title: 'Mashalify - Verify Email',
  },


  // =====================================
  // RESET PASSWORD
  // =====================================

  {
    path: 'auth/reset-password',

    loadComponent: () =>

      import(

        './authentication/reset-password/reset-password'

      ).then(m => m.ResetPassword),

    title: 'Mashalify - Reset Password',
  },


  // =====================================
  // STUDENT ACCOUNT ACTIVATION
  // =====================================

  {
    path: 'auth/activate-student',

    loadComponent: () =>

      import(

        './authentication/activate-student/activate-student'

      ).then(m => m.ActivateStudent),

    title: 'Mashalify - Activate Student Account',
  },

  {
    path: 'auth/activate-teacher',

    loadComponent: () =>

      import(

        './authentication/activate-teacher/activate-teacher'

      ).then(m => m.ActivateTeacher),

    title: 'Mashalify - Activate Teacher Account',
  },


  // =====================================
  // ACCESS DENIED
  // =====================================

  {
    path: 'access-denied',

    loadComponent: () =>

      import(

        './shared/authorization/pages/access-denied/access-denied'

      ).then(m => m.AccessDenied),

    title: 'Mashalify - Access Denied',
  },


  // =====================================
  // PROTECTED APPLICATION
  // =====================================

  {
    path: '',

    component: ContentLayout,

    canActivate: [
      authGuard,
    ],

    canActivateChild: [
      authChildGuard,
    ],

    children: content,
  },


  // =====================================
  // AUTHENTICATION LAYOUT
  // =====================================

  {
    path: '',

    component: AuthenticationLayout,

    children: authen,
  },


  // =====================================
  // PAGE NOT FOUND
  // =====================================

  {
    path: '**',

    redirectTo: '/error/error404',

    pathMatch: 'full',
  },

];