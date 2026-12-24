import { permissionGuard } from '../../shared/authorization/guards/permission.guard';
import { Routes } from '@angular/router';

import {

  roleGuard,

} from '../../shared/guards/role.guard';


export const academicRoutes: Routes = [

  {
    path: 'academic',

    children: [
      {
        path:'finance-reports',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','finance'],permissions:['finance.invoices.read'],childTitle:'Financial reports'},
        loadComponent:()=>import('./fees/finance-reports').then(m=>m.FinanceReports),
      },
      {
        path:'invoices',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','finance'],permissions:['finance.invoices.read'],childTitle:'Invoices'},
        loadComponent:()=>import('./fees/invoices').then(m=>m.Invoices),
      },
      {
        path:'my-invoices',canActivate:[roleGuard],
        data:{roles:['student','parent'],childTitle:'My invoices'},
        loadComponent:()=>import('./fees/invoices').then(m=>m.Invoices),
      },
      {
        path:'trial-office',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin'],permissions:['finance.trials.manage'],childTitle:'Free trials'},
        loadComponent:()=>import('./fees/trials').then(m=>m.Trials),
      },
      {
        path:'my-trials',canActivate:[roleGuard],
        data:{roles:['student'],childTitle:'My free trials'},
        loadComponent:()=>import('./fees/trials').then(m=>m.Trials),
      },
      {
        path:'scholarships',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin'],permissions:['finance.scholarships.review'],childTitle:'Scholarship review'},
        loadComponent:()=>import('./fees/scholarships').then(m=>m.Scholarships),
      },
      {
        path:'my-scholarships',canActivate:[roleGuard],
        data:{roles:['student'],childTitle:'My scholarships'},
        loadComponent:()=>import('./fees/scholarships').then(m=>m.Scholarships),
      },
      {
        path:'family-fees',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','finance'],permissions:['finance.family.read'],childTitle:'Family fees'},
        loadComponent:()=>import('./fees/family-fees').then(m=>m.FamilyFees),
      },
      {
        path:'my-family',canActivate:[roleGuard],
        data:{roles:['parent'],childTitle:'My family'},
        loadComponent:()=>import('./fees/family-fees').then(m=>m.FamilyFees),
      },
      {
        path:'student-fees',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','finance'],permissions:['finance.assignments.read'],childTitle:'Student fees'},
        loadComponent:()=>import('./fees/student-fees').then(m=>m.StudentFees),
      },
      {
        path:'my-fees',canActivate:[roleGuard],
        data:{roles:['student'],childTitle:'My fees'},
        loadComponent:()=>import('./fees/student-fees').then(m=>m.StudentFees),
      },
      {
        path:'fee-policies',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','finance'],permissions:['finance.fees.read'],childTitle:'Fee policies'},
        loadComponent:()=>import('./fees/fee-policies').then(m=>m.FeePolicies),
      },
      {
        path:'attendance-reports',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr'],permissions:['academic.attendance.reports.read'],childTitle:'Attendance reports'},
        loadComponent:()=>import('./attendance/attendance-reports').then(m=>m.AttendanceReports),
      },
      {
        path:'attendance-warnings',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr'],permissions:['academic.warnings.read'],childTitle:'Attendance warnings'},
        loadComponent:()=>import('./attendance/attendance-warnings').then(m=>m.AttendanceWarnings),
      },
      {
        path:'my-warnings',canActivate:[roleGuard],
        data:{roles:['student','teacher'],childTitle:'My warnings'},
        loadComponent:()=>import('./attendance/attendance-warnings').then(m=>m.AttendanceWarnings),
      },
      {
        path:'attendance-reviews',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr'],permissions:['academic.corrections.review'],childTitle:'Attendance reviews'},
        loadComponent:()=>import('./attendance/attendance-corrections').then(m=>m.AttendanceCorrections),
      },
      {
        path:'my-corrections',canActivate:[roleGuard],
        data:{roles:['student','teacher'],childTitle:'My corrections'},
        loadComponent:()=>import('./attendance/attendance-corrections').then(m=>m.AttendanceCorrections),
      },
      {
        path:'teacher-attendance',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr'],permissions:['academic.teacher-attendance.read'],childTitle:'Teacher attendance'},
        loadComponent:()=>import('./attendance/teacher-attendance').then(m=>m.TeacherAttendance),
      },
      {
        path:'my-teaching-record',canActivate:[roleGuard],
        data:{roles:['teacher'],childTitle:'My teaching record'},
        loadComponent:()=>import('./attendance/teacher-attendance').then(m=>m.TeacherAttendance),
      },
      {
        path:'my-attendance',canActivate:[roleGuard],
        data:{roles:['student'],childTitle:'My attendance'},
        loadComponent:()=>import('./attendance/student-attendance').then(m=>m.StudentAttendance),
      },
      {
        path:'attendance/:id',canActivate:[roleGuard],
        data:{roles:['teacher'],childTitle:'Student attendance'},
        loadComponent:()=>import('./attendance/student-attendance').then(m=>m.StudentAttendance),
      },
      {
        path:'attendance-policy',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin'],permissions:['academic.attendance.policy.manage'],childTitle:'Attendance settings'},
        loadComponent:()=>import('./attendance/attendance-policy').then(m=>m.AttendancePolicy),
      },
      {
        path:'my-classes',canActivate:[roleGuard],
        data:{roles:['teacher','student'],childTitle:'My classes'},
        loadComponent:()=>import('./personal/my-classes').then(m=>m.MyClasses),
      },
      {
        path:'classes',canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr','manager'],permissions:['academic.classes.read'],childTitle:'Online classes'},
        loadComponent:()=>import('./classes/class-office').then(m=>m.ClassOffice),
      },
      {
        path:'office', canActivate:[roleGuard,permissionGuard],
        data:{roles:['admin','hr','manager'],permissions:['academic.catalog.read'],childTitle:'Academic management'},
        loadComponent:()=>import('./office/academic-office').then(m=>m.AcademicOffice),
      },
      {
        path:'my-qualifications', canActivate:[roleGuard],
        data:{roles:['teacher'],childTitle:'My qualifications'},
        loadComponent:()=>import('./office/academic-office').then(m=>m.AcademicOffice),
      },

      // =====================================
      // QURAN READING
      // =====================================

      {
        path: 'quran/reading',

        canActivate: [roleGuard],

        data: {

          roles: [

            'admin',

            'teacher',

            'student',

          ],

        },

        loadChildren: () =>

          import(
            './learning/quran/reading/reading.routes'
          ).then(m => m.readingRoutes),

      },
{
  path: 'qaida',

  canActivate: [roleGuard],

  data: {
    roles: [
      'admin',
      'teacher',
      'student',
    ],
  },

  loadChildren: () =>
    import('./learning/qaida/qaida.routes')
      .then(m => m.qaidaRoutes),
},

      // =====================================
      // QURAN WORD BY WORD
      // =====================================

      {
        path: 'quran/word-by-word',

        canActivate: [roleGuard],

        data: {

          roles: [

            'admin',

            'teacher',

            'student',

          ],

        },

        loadChildren: () =>

          import(
            './learning/quran/word-by-word/word-by-word.routes'
          ).then(m => m.wordByWordRoutes),

      },

    ],

  },

];