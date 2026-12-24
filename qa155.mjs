import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('./src/app/'+p,import.meta.url),'utf8');
const js=s=>stripTypeScriptTypes(s,{mode:'transform'});
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const file=p=>mod(js(read(p+'.ts')));
const folder='feutures/academic/office/';
const paths=file('shared/constants/dashboard-routes');
const perms=file('shared/authorization/constants/permissions.constants');
const links=js(read('shared/constants/workspace-links.ts')).replace("'./dashboard-routes'",JSON.stringify(paths)).replace("'../authorization/constants/permissions.constants'",JSON.stringify(perms));
const {availableWorkspaceLinks}=await import(mod(links));
for(const role of ['admin','hr','manager','student','parent','teacher','finance']){
 for(const allowed of [false,true]){
  const visible=availableWorkspaceLinks(role,allowed?['academic.classes.read']:[]).map(x=>x.path);
  assert.equal(visible.includes('/academic/classes'),allowed&&['admin','hr','manager'].includes(role),role);
  assert.equal(visible.includes('/academic/my-qualifications'),role==='teacher',role);
  assert.equal(visible.includes('/teacher-management/student-feedback'),role==='student');
 }
}
const prefix='feutures/academic/classes/';
const original=file(folder+'office-labels');
const code=js(read(prefix+'class-labels.ts')).replace("'../office/office-labels'",JSON.stringify(original));
const {words}=await import(mod(code));
const html=read(prefix+'class-office.html');
for(const m of html.matchAll(/\bt\('([a-zA-Z]+)'\)/g))assert(words[m[1]]?.length===3,m[1]);
assert(read('feutures/academic/academic.routes.ts').replace(/\s/g,'').includes("path:'classes',canActivate:[roleGuard,permissionGuard]"));
console.log('PASS menu and route declarations and static label keys. No Angular compile or API calls.');
