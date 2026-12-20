import { Injectable, OnDestroy, effect, inject, untracked } from '@angular/core';
import { Subject, BehaviorSubject, fromEvent, debounceTime, takeUntil, filter } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { AcademyAuthService } from './academy-auth.service';
import type { UserRole } from '../models/auth.model';
import { PermissionService } from '../authorization/services/permission.service';
import { availableWorkspaceLinks, workspaceIcon } from '../constants/workspace-links';
import type { PermissionCode } from '../authorization/constants/permissions.constants';

export interface Menu {
  headTitle?: string;
  path?: string;
  title?: string;
  icon?: string;
  type?: string;
  badgeValue?: string;
  badgeClass?: string;
  badgeText?: string;
  active?: boolean;
  selected?: boolean;
  children?: Menu[];
  target?: boolean;
  dirchange?: boolean;
  roles?: UserRole[];
  permissions?: readonly PermissionCode[];
  permissionMode?: 'all' | 'any';
}

@Injectable({ providedIn: 'root' })
export class NavService implements OnDestroy {
  private readonly academyAuth = inject(AcademyAuthService);
  private readonly permissionService = inject(PermissionService);
  private readonly unsubscriber = new Subject<void>();

  public screenWidth = new BehaviorSubject<number>(window.innerWidth);
  public search = false;
  public language = false;
  public megaMenu = false;
  public levelMenu = false;
  public megaMenuColapse = window.innerWidth < 1199;
  public collapseSidebar = window.innerWidth < 991;
  public horizontal = window.innerWidth >= 991;
  public fullScreen = false;
  active: any;

  // Keep the existing public API used by the Zynix sidebar.
  public MENUITEMS: Menu[] = [];
  public items = new BehaviorSubject<Menu[]>([]);

  constructor(private router: Router) {
    effect(() => {
      const role = this.academyAuth.role();
      // Read permission signals even when the current menu is role-only.
      const ready = this.permissionService.ready();
      const granted = new Set(ready ? this.permissionService.permissionCodes() : []);
      const menus = this.buildMenus(role, [...granted]);

      untracked(() => {
        this.MENUITEMS = menus;
        this.items.next(menus);
      });
    });

    fromEvent(window, 'resize')
      .pipe(debounceTime(1000), takeUntil(this.unsubscriber))
      .subscribe(() => {
        const width = window.innerWidth;
        this.setScreenWidth(width);
        if (width < 991) {
          this.closeMobileSidebar();
        }
        if (width < 1199) {
          this.megaMenuColapse = true;
        }
      });

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.unsubscriber),
      )
      .subscribe(() => {
        if (window.innerWidth < 991) {
          this.closeMobileSidebar();
        }
      });
  }

  private closeMobileSidebar(): void {
    this.collapseSidebar = true;
    this.megaMenu = false;
    this.levelMenu = false;
  }

  private setScreenWidth(width: number): void {
    this.screenWidth.next(width);
  }

  private buildMenus(role: UserRole | null | undefined, granted: readonly string[]): Menu[] {
    const sections = new Map<string, Menu[]>();
    for (const link of availableWorkspaceLinks(role, granted)) {
      const links = sections.get(link.section) ?? [];
      links.push({title:link.title,path:link.path,type:'link',icon:workspaceIcon(link.icon),dirchange:false});
      sections.set(link.section, links);
    }
    return [...sections].flatMap(([headTitle, links]) => [{headTitle}, ...links]);
  }

  ngOnDestroy(): void {
    this.unsubscriber.next();
    this.unsubscriber.complete();
    this.screenWidth.complete();
    this.items.complete();
  }

}
