import {
  Component,
  DOCUMENT,
  Inject,
  inject,
  DestroyRef,
  OnInit,
} from '@angular/core';

import {
  Menu,
  NavService,
} from '../../services/nav.service';

import {
  NavigationEnd,
  Router,
} from '@angular/router';

import {
  filter,
} from 'rxjs';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  AppStateService,
} from '../../services/app-state.service';

import {
  AuthorizationInitializerService,
} from '../../authorization/services/authorization-initializer.service';


@Component({

  selector: 'app-content-layout',

  standalone: false,

  templateUrl: './content-layout.html',

  styleUrl: './content-layout.scss',

})
export class ContentLayout implements OnInit {

  // =====================================
  // INITIALIZE AUTHORIZATION SERVICE
  // =====================================

  private readonly destroyRef =
    inject(DestroyRef);


  // =====================================
  // COMPONENT STATE
  // =====================================

  public menuItems: Menu[] = [];

  public layoutClass = 'container-fluid';

  public menuItem = {

    active: false,

  };


  // =====================================
  // CONSTRUCTOR
  // =====================================

  constructor(

    @Inject(DOCUMENT)
    private readonly doc: Document,

    private readonly navServices: NavService,

    private readonly router: Router,

    private readonly appStateService: AppStateService,

  ) {

    // Start the root authorization initializer.

    inject(AuthorizationInitializerService);


    // ===================================
    // SIDEBAR MENU
    // ===================================

    this.navServices.items

      .pipe(

        takeUntilDestroyed(this.destroyRef),

      )

      .subscribe(items => {

        this.menuItems = items;

      });


    // ===================================
    // ROUTE CHANGES
    // ===================================

    this.router.events

      .pipe(

        filter(

          event => event instanceof NavigationEnd,

        ),

        takeUntilDestroyed(this.destroyRef),

      )

      .subscribe(() => {

        window.scrollTo(0, 0);

        this.updateLayoutClass(

          this.router.url,

        );

      });


    // ===================================
    // APPLICATION STATE
    // ===================================

    this.appStateService.state$

      .pipe(

        takeUntilDestroyed(this.destroyRef),

      )

      .subscribe(state => {

        if (!state) {

          return;

        }

        const html =
          this.doc.documentElement;

        if (window.innerWidth <= 992) {

          html.setAttribute(

            'data-toggled',

            'close',

          );

        }

        if (

          state.menuStyles === 'menu-hover' ||

          state.menuStyles === 'icon-hover'

        ) {

          this.clearNav();

        }

      });


    // ===================================
    // INITIAL MOBILE SIDEBAR
    // ===================================

    if (window.innerWidth <= 992) {

      this.doc.documentElement.setAttribute(

        'data-toggled',

        'close',

      );

    }

  }


  // =====================================
  // INITIALIZATION
  // =====================================

  ngOnInit(): void {

    this.updateLayoutClass(

      this.router.url,

    );

  }


  // =====================================
  // CLEAR ALL ACTIVE NAVIGATION
  // =====================================

  clearNav(): void {

    const clearItems = (

      items: Menu[],

    ): void => {

      items.forEach(item => {

        item.active = false;

        if (item.children?.length) {

          clearItems(item.children);

        }

      });

    };

    clearItems(this.menuItems);

  }


  // =====================================
  // CLEAR DROPDOWN
  // =====================================

  clearNavDropdown(): void {

    this.menuItems.forEach(item => {

      item.active = false;

      item.children?.forEach(child => {

        child.active = false;

      });

    });

  }


  // =====================================
  // BODY CLICK HANDLER
  // =====================================

  clickOnBody(): void {

    this.doc

      .querySelector('#responsive-overlay')

      ?.classList.remove('active');

    const html =
      this.doc.documentElement;


    if (window.innerWidth <= 992) {

      html.setAttribute(

        'data-toggled',

        'close',

      );

    }

    html.removeAttribute(

      'data-icon-text',

    );

    this.menuItem.active =
      !this.menuItem.active;


    // ===================================
    // HORIZONTAL NAVIGATION
    // ===================================

    if (

      html.getAttribute('data-nav-layout')
        === 'horizontal' &&

      window.innerWidth >= 992

    ) {

      this.clearNavDropdown();

    }


    // ===================================
    // NAVIGATION STYLE
    // ===================================

    const navStyle =
      html.getAttribute('data-nav-style');

    if (

      navStyle === 'menu-click' ||

      navStyle === 'menu-hover' ||

      navStyle === 'icon-click' ||

      navStyle === 'icon-hover'

    ) {

      this.doc

        .querySelector('.double-menu-active')

        ?.setAttribute(

          'style',

          'display: none;',

        );

    }

  }


  // =====================================
  // UPDATE LAYOUT CLASS
  // =====================================

  private updateLayoutClass(

    currentRoute: string,

  ): void {

    const path =
      currentRoute.split(/[?#]/)[0];

    this.layoutClass =

      path === '/pages/terms-conditions' ||

      path === '/pages/faqs'

        ? 'container'

        : 'container-fluid';

  }


  // =====================================
  // CLOSE MOBILE SIDEBAR
  // =====================================

  clearToggle(): void {

    this.doc.documentElement.setAttribute(

      'data-toggled',

      'close',

    );

    this.doc

      .querySelector('#responsive-overlay')

      ?.classList.remove('active');

  }

}