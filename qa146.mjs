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
  const visible=availableWorkspaceLinks(role,allowed?['academic.catalog.read']:[]).map(x=>x.path);
  assert.equal(visible.includes('/academic/office'),allowed&&['admin','hr','manager'].includes(role),role);
  assert.equal(visible.includes('/academic/my-qualifications'),role==='teacher',role);
  assert.equal(visible.includes('/teacher-management/student-feedback'),role==='student');
 }
}
const {labels}=await import(file(folder+'office-labels'));
const html=read(folder+'academic-office.html');
for(const [k,v] of Object.entries(labels))assert(v.length===3&&v.every(x=>x.trim()),k);
for(const m of html.matchAll(/\bt\('([a-zA-Z]+)'\)/g))assert(labels[m[1]],m[1]);
const routes=read('feutures/academic/academic.routes.ts').replace(/\s/g,'');
assert(routes.includes("path:'office',canActivate:[roleGuard,permissionGuard]"));
assert(routes.includes("path:'my-qualifications',canActivate:[roleGuard]"));
assert(routes.includes("path:'quran/reading'")&&routes.includes("path:'qaida'"));
console.log('PASS 14 menu cases, student feedback link, academic route declarations and '+Object.keys(labels).length+' trilingual labels. Run ng build separately.');
