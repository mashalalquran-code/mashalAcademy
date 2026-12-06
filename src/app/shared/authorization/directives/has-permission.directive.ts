import {

  Directive,

  TemplateRef,

  ViewContainerRef,

  effect,

  inject,

  input,

} from '@angular/core';

import {
  PermissionService,
} from '../services/permission.service';

import type {
  PermissionMode,
} from '../models/authorization.model';


@Directive({

  selector: '[appHasPermission]',

  standalone: true,

})
export class HasPermissionDirective {

  private readonly templateRef =
    inject(TemplateRef<unknown>);

  private readonly viewContainer =
    inject(ViewContainerRef);

  private readonly permissionService =
    inject(PermissionService);


  // =====================================
  // DIRECTIVE INPUTS
  // =====================================

  readonly appHasPermission = input.required<

    string | readonly string[]

  >();


  readonly appHasPermissionMode =
    input<PermissionMode>('all');


  private hasView = false;


  constructor() {

    effect(() => {

      const value =
        this.appHasPermission();

      const mode =
        this.appHasPermissionMode();

      const permissions =

        typeof value === 'string'

          ? [value]

          : value;


      // =================================
      // CHECK PERMISSION
      // =================================

      const allowed =

        mode === 'any'

          ? this.permissionService
              .hasAnyPermission(
                permissions,
              )

          : mode === 'all'

            ? this.permissionService
                .hasAllPermissions(
                  permissions,
                )

            : false;


      // =================================
      // DISPLAY AUTHORIZED ELEMENT
      // =================================

      if (allowed && !this.hasView) {

        this.viewContainer
          .createEmbeddedView(
            this.templateRef,
          );

        this.hasView = true;

      }


      // =================================
      // REMOVE UNAUTHORIZED ELEMENT
      // =================================

      if (!allowed && this.hasView) {

        this.viewContainer.clear();

        this.hasView = false;

      }

    });

  }

}