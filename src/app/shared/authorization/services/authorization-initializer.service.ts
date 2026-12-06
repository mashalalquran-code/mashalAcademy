import {
  Injectable,
  inject,
  effect,
  computed,
  untracked,
} from '@angular/core';

import {
  AcademyAuthService,
} from '../../services/academy-auth.service';

import {
  PermissionService,
} from './permission.service';


@Injectable({
  providedIn: 'root',
})
export class AuthorizationInitializerService {

  private readonly auth =
    inject(AcademyAuthService);

  private readonly permissions =
    inject(PermissionService);


  // =====================================
  // CURRENT AUTHENTICATED IDENTITY
  // =====================================

  private readonly identity = computed(() => {

    const authenticated =
      this.auth.isAuthenticated();

    const userId =
      this.auth.currentUser()?.id;

    const sessionId =
      this.auth.sessionId();

    if (

      !authenticated ||

      !userId ||

      !sessionId

    ) {

      return null;

    }

    return `${userId}:${sessionId}`;

  });


  constructor() {

    effect(onCleanup => {

      const identity = this.identity();


      // =================================
      // LOGOUT OR INVALID SESSION
      // =================================

      if (!identity) {

        untracked(() => {

          this.permissions.clear();

        });

        return;

      }


      // =================================
      // LOGIN OR SESSION RESTORE
      // =================================

      const subscription = untracked(() =>

        this.permissions

          .ensurePermissions()

          .subscribe(),

      );


      // =================================
      // CANCEL OLD SUBSCRIPTION
      // =================================

      onCleanup(() => {

        subscription.unsubscribe();

      });

    });

  }

}