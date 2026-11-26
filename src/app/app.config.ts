import {
  ApplicationConfig,
  importProvidersFrom,
  inject,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';

import {
  provideRouter,
} from '@angular/router';

import {
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';

import {
  BrowserAnimationsModule,
} from '@angular/platform-browser/animations';

import { ToastrModule } from 'ngx-toastr';

import {
  AngularFireModule,
} from '@angular/fire/compat';

import {
  AngularFireAuthModule,
} from '@angular/fire/compat/auth';

import {
  AngularFirestoreModule,
} from '@angular/fire/compat/firestore';

import {
  AngularFireDatabaseModule,
} from '@angular/fire/compat/database';

import {
  provideFlatpickrDefaults,
} from 'angularx-flatpickr';

import {
  provideTranslateService,
} from '@ngx-translate/core';

import {
  provideTranslateHttpLoader,
} from '@ngx-translate/http-loader';

import { firstValueFrom } from 'rxjs';

import {
  environment,
} from '../environments/environment';

import { routes } from './app.routes';

import {
  LanguageService,
} from './shared/services/language.service';

import {
  AcademyAuthService,
} from './shared/services/academy-auth.service';

import {
  authInterceptor,
} from './shared/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {

  providers: [

    provideZonelessChangeDetection(),

    provideFlatpickrDefaults(),

    provideRouter(routes),

    provideHttpClient(
      withInterceptors([
        authInterceptor,
      ]),
    ),

    importProvidersFrom(

      AngularFireModule.initializeApp(
        environment.firebase,
      ),

      AngularFireDatabaseModule,

      AngularFirestoreModule,

      AngularFireAuthModule,

      BrowserAnimationsModule,

      ToastrModule.forRoot({
        timeOut: 15000,
        closeButton: true,
        progressBar: true,
      }),

    ),

    provideTranslateService({

      fallbackLang: 'eng',

      loader: provideTranslateHttpLoader({
        prefix: './i18n/',
        suffix: '.json',
        failOnError: true,
      }),

    }),

    provideAppInitializer(() =>
      inject(LanguageService).initialize(),
    ),

    // Restore the authentication session.
    provideAppInitializer(() => {

      const auth =
        inject(AcademyAuthService);

      return firstValueFrom(
        auth.restoreSession(),
      );

    }),

  ],

};