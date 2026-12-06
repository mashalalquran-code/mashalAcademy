import { Injectable, OnDestroy, effect, inject, untracked } from '@angular/core';
import { Subject, BehaviorSubject, fromEvent, debounceTime, takeUntil, filter } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { AcademyAuthService } from './academy-auth.service';
import type { UserRole } from '../models/auth.model';
import { PermissionService } from '../authorization/services/permission.service';
import { PERMISSIONS } from '../authorization/constants/permissions.constants';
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
      const menus = role
        ? this.filterSections(this.allMenus, role, granted)
        : [];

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

  // Filter each original section independently so an empty heading
  // cannot accidentally become attached to the following section.
  private filterSections(
    menus: Menu[],
    role: UserRole,
    granted: ReadonlySet<string>,
  ): Menu[] {
    const result: Menu[] = [];
    let index = 0;

    while (index < menus.length) {
      const item = menus[index];
      if (!item) break;

      if (!item.headTitle) {
        result.push(...this.filterMenus([item], role, granted));
        index++;
        continue;
      }

      let end = index + 1;
      while (end < menus.length && !menus[end]?.headTitle) {
        end++;
      }

      const children = this.filterMenus(
        menus.slice(index + 1, end), role, granted,
      );
      if (children.length) {
        result.push(...this.filterMenus([item], role, granted));
        result.push(...children);
      }
      index = end;
    }

    return result;
  }

  private filterMenus(
    menus: Menu[],
    role: UserRole,
    granted: ReadonlySet<string>,
    inheritedAccess = false,
  ): Menu[] {
    return menus.flatMap(menu => {
      const hasRolePolicy = menu.roles !== undefined;
      const hasPermissionPolicy = menu.permissions !== undefined;

      // Explicit policies are ANDed; unconfigured children inherit access.
      const roleAllowed = !hasRolePolicy || menu.roles!.includes(role);
      const permissionAllowed = !hasPermissionPolicy || (
        menu.permissions!.length > 0 && (
          menu.permissionMode === 'any'
            ? menu.permissions!.some(code => granted.has(code))
            : menu.permissions!.every(code => granted.has(code))
        )
      );
      const allowed = hasRolePolicy || hasPermissionPolicy
        ? roleAllowed && permissionAllowed
        : inheritedAccess;

      if (!allowed) return [];
      if (!menu.children) return [{ ...menu }];

      const children = this.filterMenus(menu.children, role, granted, allowed);
      return children.length ? [{ ...menu, children }] : [];
    });
  }

  ngOnDestroy(): void {
    this.unsubscriber.next();
    this.unsubscriber.complete();
    this.screenWidth.complete();
    this.items.complete();
  }

  private readonly allMenus: Menu[] = [
    // Dashboard
    { headTitle: 'Admin', roles: ['admin'] },
    {
      title: 'Admin',
      roles: ['admin'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
      {
      path: '/dashboards/admin',
      title: 'Dashboard',
      type: 'link',
      dirchange: false,
    },

     {
  path: '/dashboards/admin/security',

  title: 'Security Dashboard',

  type: 'link',

  roles: ['admin'],
},
      ],
    },
     { headTitle: 'Finance', roles: ['finance'] },
    {
      title: 'Finance',
      roles: ['finance'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
       {
          path: '/dashboards/finance',
          title: 'Finance',
          type: 'link',
          dirchange: false
        },
  ]},
   { headTitle: 'HR', roles: ['hr'] },
    {
      title: 'HR',
      roles: ['hr'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
        {
          path: '/dashboards/HR',
          title: 'HR',
          type: 'link',
          dirchange: false
        },
  ]},
   { headTitle: 'Manager', roles: ['manager'] },
  {
      title: 'Manager',
      roles: ['manager'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
         {
          path: '/dashboards/manager',
          title: 'Manager',
          type: 'link',
          dirchange: false
        },
  ]},
    // Shared staff registration: independent of dashboard roles.
   {
  headTitle: 'Student Management',

  permissions: [

    PERMISSIONS.STUDENTS.READ,

    PERMISSIONS.STUDENTS.CREATE,

  ],

  permissionMode: 'any',

},

{

  title: 'Student Management',

  type: 'sub',

  icon: `<svg
    xmlns="http://www.w3.org/2000/svg"
    class="side-menu__icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8">

    <circle cx="9" cy="7" r="3"/>

    <path d="M3 20v-2a6 6 0 0 1 12 0v2M19 8v6m-3-3h6"/>

  </svg>`,

  active: false,

  selected: false,

  dirchange: false,

  permissions: [

    PERMISSIONS.STUDENTS.READ,

    PERMISSIONS.STUDENTS.CREATE,

  ],

  permissionMode: 'any',

  children: [

    // =================================
    // ALL STUDENTS
    // =================================

    {

      path: '/student-management/list',

      title: 'All Students',

      type: 'link',

      dirchange: false,

      permissions: [

        PERMISSIONS.STUDENTS.READ,

      ],

    },


    // =================================
    // CREATE STUDENT
    // =================================

    {

      path: '/student-management/create',

      title: 'Create Student',

      type: 'link',

      dirchange: false,

      permissions: [

        PERMISSIONS.STUDENTS.CREATE,

        PERMISSIONS.ACCOUNTS.CREATE,

        PERMISSIONS.LOOKUPS.READ,

      ],

      permissionMode: 'all',

    },

  ],

},

    { headTitle: 'Students', roles: ['student'] },
  {
      title: 'Students',
      roles: ['student'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
        { path: '/dashboards/students', title: 'Dashboard', type: 'link', dirchange: false },
       {
          path: '/dashboards/students/my-courses',
          title: 'My Courses',
          type: 'link',
          dirchange: false,
          roles: ['student'],
        },
        {
          path: '/students/daily-lessons',
          title: 'Daily Lessons',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/class-schedule',
          title: 'Class Schedule',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/attendance',
          title: 'Attendance',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/assignments',
          title: 'Assignments',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/homework',
          title: 'Homework',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/exams',
          title: 'Exams',
          type: 'link',
          dirchange: false
        },
        {
          path: '/students/exam-results',
          title: 'Exam Results',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/grades-performance',
          title: 'Grades & Performance',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/learning-progress',
          title: 'Learning Progress',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/study-materials',
          title: 'Study Materials',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/live-classes',
          title: 'Live Classes',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/recorded-lessons',
          title: 'Recorded Lessons',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/teacher-feedback',
          title: 'Teacher Feedback',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/my-fees',
          title: 'My Fees',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/pyment-history',
          title: 'Payment History',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/invoices-receipts',
          title: 'Invoices & Receipts',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/certificates',
          title: 'Certificates',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/announcements',
          title: 'Announcements',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/notifications',
          title: 'Notifications',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/messages',
          title: 'Messages',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/calendar',
          title: 'Calendar',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/academic-history',
          title: 'Academic History',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/learning-resources',
          title: 'Learning Resources',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/support-help-center',
          title: 'Support & Help Center',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/feedback-complaints',
          title: 'Feedback & Complaints',
          type: 'link',
          dirchange: false
        },
         {
          path: '/students/settings',
          title: 'Settings',
          type: 'link',
          dirchange: false
        },
  ]},
   { headTitle: 'Teachers', roles: ['teacher'] },
  {
      title: 'Teachers',
      roles: ['teacher'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      selected: false,
      active: false,
      dirchange: false,
      children: [
        {
          path: '/dashboards/teachers',
          title: 'Teachers',
          type: 'link',
          dirchange: false
        },
  ]},
    { headTitle: 'Parent', roles: ['parent'] },
    {
      title: 'Parent',
      roles: ['parent'],
      icon: `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"></rect><path d="M104,216V152h48v64h64V120a8,8,0,0,0-2.34-5.66l-80-80a8,8,0,0,0-11.32,0l-80,80A8,8,0,0,0,40,120v96Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"></path></svg>`,
      type: 'sub',
      active: false,
      selected: false,
      dirchange: false,
      children: [
        { path: '/dashboards/parent', title: 'Dashboard', type: 'link', dirchange: false },
      ],
    },
   
    {
  headTitle: 'Account',

  roles: [
    'admin',
    'hr',
    'finance',
    'manager',
    'student',
    'teacher',
    'parent',
  ],
},
{
  path: '/academic/quran/reading',

  title: 'Quran Reading',

  type: 'link',

  dirchange: false,

  roles: [
    'admin',
    'teacher',
    'student',
  ],
},
{
  path: '/academic/quran/word-by-word',

  title: 'Quran Word by Word',

  type: 'link',

  dirchange: false,

  roles: [

    'admin',

    'teacher',

    'student',

  ],
},
{
  title: 'Qaida Learning',

  roles: [
    'admin',
    'teacher',
    'student',
  ],

  icon: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="side-menu__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round">

      <path d="M12 7v14"/>

      <path d="M3 4c4-1 7 0 9 3
               2-3 5-4 9-3v15
               c-4-1-7 0-9 2
               -2-2-5-3-9-2z"/>
    </svg>
  `,

  type: 'sub',

  active: false,

  selected: false,

  dirchange: false,

  children: [

    {
      path: '/academic/qaida/noorani/1',

      title: 'Noorani Qaida',

      type: 'link',

      dirchange: false,

      roles: [
        'admin',
        'teacher',
        'student',
      ],
    },

  ],
},
{
  path: '/account/security',

  title: 'Account Security',

  type: 'link',

  icon: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="side-menu__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/>
      <path d="m9 12 2 2 4-4"/>
    </svg>
  `,

  active: false,

  selected: false,

  dirchange: false,

  roles: [
    'admin',
    'hr',
    'finance',
    'manager',
    'student',
    'teacher',
    'parent',
  ],
},
  ];
}
