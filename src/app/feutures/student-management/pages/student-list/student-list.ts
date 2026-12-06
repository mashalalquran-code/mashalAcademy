import {
  Component,
  ChangeDetectionStrategy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import {
  CommonModule,
} from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import {
  RouterLink,
} from '@angular/router';

import {
  timer,
  switchMap,
  finalize,
} from 'rxjs';

import {
  StudentManagementService,
} from '../../services/student-management.service';

import {
  AcademyAuthService,
} from '../../../../shared/services/academy-auth.service';

import {
  PermissionService,
} from '../../../../shared/authorization/services/permission.service';

import {
  PERMISSIONS,
} from '../../../../shared/authorization/constants/permissions.constants';

import type {
  StudentListItem,
  StudentPagination,
  StudentQuery,
  StudentSortBy,
  StudentSortOrder,
} from '../../models/student-management.model';


// =====================================
// DEFAULT QUERY
// =====================================

const DEFAULT_QUERY: StudentQuery = {

  page: 1,
  limit: 20,

  search: '',
  status: '',
  gender: '',
  accountType: '',
  isActive: '',

  sortBy: 'createdAt',
  sortOrder: 'DESC',

};


const EMPTY_PAGINATION: StudentPagination = {

  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,

};


@Component({

  selector: 'app-student-list',

  standalone: true,

  imports: [

    CommonModule,
    ReactiveFormsModule,
    RouterLink,

  ],

  templateUrl: './student-list.html',

 styleUrls: [
  './student-list.scss',
  '../../styles/student-theme.scss',
],

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class StudentList {

  private readonly api =
    inject(StudentManagementService);

  private readonly fb =
    inject(FormBuilder).nonNullable;

  private readonly auth =
    inject(AcademyAuthService);

  readonly permissionService =
    inject(PermissionService);


  // =====================================
  // COMPONENT STATE
  // =====================================

  readonly students =
    signal<StudentListItem[]>([]);

  readonly pagination =
    signal<StudentPagination>({
      ...EMPTY_PAGINATION,
    });

  readonly loading =
    signal(false);

  readonly error =
    signal<string | null>(null);

  private readonly reloadCounter =
    signal(0);

  private readonly query =
    signal<StudentQuery>({
      ...DEFAULT_QUERY,
    });


  // =====================================
  // AUTHORIZATION
  // =====================================

  readonly canRead = computed(() =>

    this.permissionService.hasPermission(

      PERMISSIONS.STUDENTS.READ,

    ),

  );
readonly canEdit = computed(() =>

  this.permissionService.hasAllPermissions([

    PERMISSIONS.STUDENTS.READ,

    PERMISSIONS.STUDENTS.UPDATE,

  ]),

);

  readonly canCreate = computed(() =>

    this.permissionService.hasAllPermissions([

      PERMISSIONS.STUDENTS.CREATE,

      PERMISSIONS.ACCOUNTS.CREATE,

      PERMISSIONS.LOOKUPS.READ,

    ]),

  );


  private readonly identity = computed(() => {

    const userId =
      this.auth.currentUser()?.id;

    const sessionId =
      this.auth.sessionId();

    return this.auth.isAuthenticated() &&
      userId &&
      sessionId

      ? `${userId}:${sessionId}`

      : null;

  });


  // =====================================
  // FILTER OPTIONS
  // =====================================

  readonly statuses = [

    { code: 'pending', name: 'Pending' },

    { code: 'active', name: 'Active' },

    { code: 'inactive', name: 'Inactive' },

    { code: 'suspended', name: 'Suspended' },

    { code: 'graduated', name: 'Graduated' },

    { code: 'archived', name: 'Archived' },

  ];


  readonly genders = [

    { code: 'male', name: 'Male' },

    { code: 'female', name: 'Female' },

    { code: 'other', name: 'Other' },

  ];


  readonly accountTypes = [

    { code: 'individual', name: 'Individual' },

    { code: 'family', name: 'Family' },

    { code: 'organization', name: 'Organization' },

  ];


  readonly pageSizes = [
    10, 20, 50, 100,
  ];


  // =====================================
  // FILTER FORM
  // =====================================

  readonly filters = this.fb.group({

    search: [
      '',
      Validators.maxLength(100),
    ],

    status: [''],

    gender: [''],

    accountType: [''],

    isActive:
      this.fb.control<'' | 'true' | 'false'>(''),

    sortBy:
      this.fb.control<StudentSortBy>('createdAt'),

    sortOrder:
      this.fb.control<StudentSortOrder>('DESC'),

    limit:
      this.fb.control<number>(20),

  });


  // =====================================
  // PAGINATION INFORMATION
  // =====================================

  readonly showingFrom = computed(() => {

    const pagination =
      this.pagination();

    if (!this.students().length) {

      return 0;

    }

    return (

      (pagination.page - 1) *

      pagination.limit

    ) + 1;

  });


  readonly showingTo = computed(() => {

    if (!this.students().length) {

      return 0;

    }

    return this.showingFrom() +

      this.students().length - 1;

  });


  readonly pageNumbers = computed(() => {

    const {
      page,
      totalPages,
    } = this.pagination();

    const maxVisible = 5;

    const start = Math.max(

      1,

      Math.min(

        page - 2,

        totalPages - maxVisible + 1,

      ),

    );

    const end = Math.min(

      totalPages,

      start + maxVisible - 1,

    );

    return Array.from(

      {
        length: Math.max(0, end - start + 1),
      },

      (_, index) => start + index,

    );

  });


  // =====================================
  // AUTOMATIC DATA LOADING
  // =====================================

  constructor() {

    let previousIdentity = this.identity();

    effect(onCleanup => {

      const identity =
        this.identity();

      const allowed =
        this.canRead();

      let query =
        this.query();

      const revision =
        this.reloadCounter();


      untracked(() => {

        if (identity !== previousIdentity) {

          previousIdentity = identity;

          this.filters.reset();

          query = { ...DEFAULT_QUERY };

          this.query.set(query);

          this.students.set([]);

          this.error.set(null);

          this.pagination.set({
            ...EMPTY_PAGINATION,
          });

          this.loading.set(false);

          // Let the effect run again with the reset query.
          return;

        }


        this.students.set([]);

        this.error.set(null);

        this.pagination.set({

          ...EMPTY_PAGINATION,

          page: query.page,

          limit: query.limit,

        });


        if (!identity || !allowed) {

          this.loading.set(false);

          return;

        }


        this.loading.set(true);


        const isCurrent = () =>

          this.identity() === identity &&

          this.canRead() &&

          this.query() === query &&

          this.reloadCounter() === revision;


        // Small debounce prevents excessive requests.

        const subscription = timer(250)

          .pipe(

            switchMap(() =>

              this.api.getStudents(query),

            ),

            finalize(() => {

              if (isCurrent()) {

                this.loading.set(false);

              }

            }),

          )

          .subscribe({

            next: response => {

              if (!isCurrent()) {

                return;

              }

              if (
                !response.success ||
                !Array.isArray(response.data) ||
                !response.pagination
              ) {

                this.error.set(
                  'Invalid student list response.',
                );

                return;

              }


              // Recover when requested page
              // no longer exists.

              if (

                response.pagination.totalPages > 0 &&

                query.page >

                  response.pagination.totalPages

              ) {

                this.query.update(current => ({

                  ...current,

                  page:
                    response.pagination.totalPages,

                }));

                return;

              }


              this.students.set(
                response.data,
              );

              this.pagination.set(
                response.pagination,
              );

            },

            error: error => {

              if (isCurrent()) {

                this.error.set(

                  this.api.getErrorMessage(error),

                );

              }

            },

          });


        // Cancel previous search or session requests.

        onCleanup(() => {

          subscription.unsubscribe();

        });

      });

    });

  }


  // =====================================
  // SEARCH AND FILTERS
  // =====================================

  applyFilters(): void {

    if (!this.canRead()) {

      return;

    }

    if (this.filters.invalid) {

      this.filters.markAllAsTouched();

      return;

    }

    const filters =
      this.filters.getRawValue();

    this.query.set({

      ...filters,

      search: filters.search.trim(),

      limit: this.pageSizes.includes(filters.limit)

        ? filters.limit

        : 20,

      page: 1,

    });

  }


  resetFilters(): void {

    this.filters.reset();

    this.query.set({

      ...DEFAULT_QUERY,

    });

  }


  refresh(): void {

    this.reloadCounter.update(

      value => value + 1,

    );

  }


  // =====================================
  // PAGINATION
  // =====================================

  goToPage(page: number): void {

    if (

      this.loading() ||

      !Number.isInteger(page) ||

      page < 1 ||

      page > this.pagination().totalPages ||

      page > 10000 ||

      page === this.pagination().page

    ) {

      return;

    }

    this.query.update(current => ({

      ...current,

      page,

    }));

  }


  previousPage(): void {

    this.goToPage(

      this.pagination().page - 1,

    );

  }


  nextPage(): void {

    this.goToPage(

      this.pagination().page + 1,

    );

  }


  // =====================================
  // DISPLAY HELPERS
  // =====================================

  getInitials(
    student: StudentListItem,
  ): string {

    return [

      student.firstName?.trim().charAt(0),

      student.lastName?.trim().charAt(0),

    ]

      .filter(Boolean)

      .join('')

      .toUpperCase()

      || 'S';

  }

}