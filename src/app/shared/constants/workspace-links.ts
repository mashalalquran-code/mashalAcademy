import type { UserRole } from '../models/auth.model';
import { DASHBOARD_ROUTES } from './dashboard-routes';
import { PERMISSIONS as P } from '../authorization/constants/permissions.constants';

export interface WorkspaceLink {
  path: string; title: string; description: string; section: string; icon: string;
  roles: readonly UserRole[]; permissions?: readonly string[]; anyPermission?: boolean;
}
const all: UserRole[] = ['admin','hr','finance','manager','student','teacher','parent'];
const office: UserRole[] = ['admin','hr'];
const staff: UserRole[] = ['admin','hr','manager','finance'];
const learning: UserRole[] = ['admin','student','teacher'];
export const TEACHER_WORKSPACE_PERMISSIONS = [P.TEACHERS.CREATE,P.TEACHERS.INVITE,P.TEACHERS.READ,P.TEACHERS.CONTRACT_MANAGE,P.TEACHERS.FEEDBACK_READ,P.TEACHERS.INVESTIGATIONS_READ,P.TEACHERS.DISCIPLINE_READ,P.TEACHERS.HEALTH_READ] as const;
export const ROLE_NAMES: Record<UserRole,string> = {admin:'Administration',hr:'Human resources',finance:'Finance',manager:'Operations',student:'Student',teacher:'Teacher',parent:'Parent'};
const link = (path:string,title:string,description:string,section:string,icon:string,roles:readonly UserRole[],permissions?:readonly string[],anyPermission=false):WorkspaceLink => ({path,title,description,section,icon,roles,permissions,anyPermission});
export const WORKSPACE_LINKS: readonly WorkspaceLink[] = [
  ...all.map(role => link(DASHBOARD_ROUTES[role],'Overview','Your workspace at a glance.','Workspace','dashboard',[role])),
  link('/dashboards/admin/security','Security center','Monitor account and security activity.','Administration','shield',['admin']),
  link('/academic/finance-reports','Financial reports','Track collections, billed tuition and outstanding balances.','Finance','dashboard',['admin','finance'],['finance.invoices.read']),
  link('/academic/invoices','Invoices','Review monthly tuition invoices.','Finance','book',['admin','finance'],['finance.invoices.read']),
  link('/academic/my-invoices','My invoices','View and print invoices.','Finance','book',['student','parent']),
  link('/academic/trial-office','Free trials','Review trial requests and attendance.','Finance','book',['admin'],['finance.trials.manage']),
  link('/academic/my-trials','My free trials','Request a trial and check its dates.','Finance','book',['student']),
  link('/academic/scholarships','Scholarship review','Verify evidence and decide awards.','Finance','book',['admin'],['finance.scholarships.review']),
  link('/academic/my-scholarships','My scholarships','Apply for or renew a scholarship.','Finance','book',['student']),
  link('/academic/family-fees','Family fees','Manage family links and sibling rates.','Finance','book',['admin','finance'],['finance.family.read']),
  link('/academic/my-family','My family','See linked children and their family rates.','Finance','book',['parent']),
  link('/academic/student-fees','Student fees','Review fees by student and class.','Finance','book',['admin','finance'],['finance.assignments.read']),
  link('/academic/my-fees','My fees','View your agreed fees and dates.','Finance','book',['student']),
  link('/academic/fee-policies','Fee policies','Review course fees and effective dates.','Finance','book',['admin','finance'],['finance.fees.read']),
  link('/academic/attendance-reports','Attendance reports','Compare attendance by class, teacher and student.','Academics','book',['admin','hr'],['academic.attendance.reports.read']),
  link('/academic/attendance-warnings','Attendance warnings','Review repeated absence and lateness.','Academics','book',['admin','hr'],['academic.warnings.read']),
  link('/academic/my-warnings','My warnings','See your attendance alerts.','Academics','book',['student','teacher']),
  link('/academic/attendance-reviews','Attendance reviews','Decide attendance correction requests.','Academics','book',['admin','hr'],['academic.corrections.review']),
  link('/academic/my-corrections','My corrections','Request a change and follow its progress.','Academics','book',['student','teacher']),
  link('/academic/attendance-policy','Attendance settings','Review and publish attendance rules.','Academics','book',['admin'],['academic.attendance.policy.manage']),
  link('/academic/teacher-attendance','Teacher attendance','Review lessons and confirm attendance.','Academics','book',['admin','hr'],['academic.teacher-attendance.read']),
  link('/academic/my-teaching-record','My teaching record','Review monthly teaching times and attendance.','Academics','book',['teacher']),
  link('/academic/my-attendance','My attendance','Review your own attendance record.','Academics','book',['student']),
  link('/academic/my-classes','My classes','View your classes and personal timetable.','Academics','book',['teacher','student']),
  link('/academic/classes','Online classes','Classes, enrollment and timetable.','Academics','book',['admin','hr','manager'],['academic.classes.read']),
  link('/academic/office','Academic management','Courses, subjects and teaching qualifications.','Academics','book',['admin','hr','manager'],['academic.catalog.read']),
  link('/academic/my-qualifications','My qualifications','View your approved subjects, levels and languages.','Professional records','book',['teacher']),
  link('/student-management/list','All students','Find registered students and manage profiles.','Student management','users',staff,[P.STUDENTS.READ]),
  link('/student-management/create','Register student','Create an office-managed student account.','Student management','user-plus',staff,[P.STUDENTS.CREATE,P.ACCOUNTS.CREATE,P.LOOKUPS.READ]),
  link('/teacher-management','Teacher workspace','All available teacher operations.','Teacher management','dashboard',office,TEACHER_WORKSPACE_PERMISSIONS,true),
  link('/teacher-management/directory','Teacher directory','Search teacher profiles and employment records.','Teacher management','users',office,[P.TEACHERS.READ]),
  link('/teacher-management/create','Register teacher','Create a teacher account.','Teacher management','user-plus',office,[P.TEACHERS.CREATE,P.ACCOUNTS.CREATE,P.LOOKUPS.READ]),
  link('/teacher-management/onboarding','Invitations','Send and track account invitations.','Teacher management','mail',office,[P.TEACHERS.INVITE]),
  link('/teacher-management/contracts','Contracts & documents','Issue agreements and review submissions.','Teacher management','file',office,[P.TEACHERS.CONTRACT_MANAGE]),
  link('/teacher-management/complaints','Complaint inbox','Review confidential student concerns.','Compliance','message',office,[P.TEACHERS.FEEDBACK_READ]),
  link('/teacher-management/investigations','Investigations','Manage formal cases and findings.','Compliance','search',office,[P.TEACHERS.INVESTIGATIONS_READ]),
  link('/teacher-management/discipline','Disciplinary center','Manage authorized account restrictions.','Compliance','shield',office,[P.TEACHERS.DISCIPLINE_READ]),
  link('/teacher-management/health','Teacher account health','Review conduct scores and policies.','Compliance','activity',office,[P.TEACHERS.HEALTH_READ]),
  link('/teacher-management/my-documents','My documents & contracts','Review your professional compliance.','Professional records','file',['teacher']),
  link('/teacher-management/my-investigations','My official notices','Read and respond to investigation notices.','Professional records','message',['teacher']),
  link('/teacher-management/my-discipline','My disciplinary notices','View your own official decisions.','Professional records','shield',['teacher']),
  link('/teacher-management/student-feedback','Feedback & complaints','Report a concern and follow its progress.','Student support','message',['student']),
  link('/dashboards/students/my-courses','My courses','Check the availability of enrollment features.','Learning','book',['student']),
  link('/academic/quran/reading','Quran reading','Open the Quran reader.','Learning','book',learning),
  link('/academic/quran/word-by-word','Quran word by word','Study the words of each verse.','Learning','book',learning),
  link('/academic/qaida/noorani/1','Noorani Qaida','Practice letters and pronunciation.','Learning','book',learning),
  link('/account/security','Account security','Manage your sessions and email verification.','Account','shield',all),
  link('/account/change-password','Change password','Update your login password.','Account','key',all),
];
export function availableWorkspaceLinks(role: UserRole | null | undefined, codes: readonly string[]): WorkspaceLink[] {
  if (!role) return [];
  const granted = new Set(codes);
  return WORKSPACE_LINKS.filter(item => item.roles.includes(role) && (!item.permissions?.length || (item.anyPermission ? item.permissions.some(p=>granted.has(p)) : item.permissions.every(p=>granted.has(p)))));
}
export const ICON_PATHS: Record<string,string> = {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M21 21v-2a6 6 0 0 0-4-5"/>',
  'user-plus':'<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M19 7v6M16 10h6"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  message:'<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  book:'<path d="M12 7v14M3 4h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v14h-5a4 4 0 0 0-4 3 4 4 0 0 0-4-3H3z"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9 2 2-3 3 1 1-3 3-1-1-3 3"/>',
};
export function workspaceIcon(icon: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[icon] ?? ICON_PATHS['dashboard']}</svg>`;
}
