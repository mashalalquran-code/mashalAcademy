import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function read(path){return readFileSync(new URL('./src/app/'+path+'.ts',import.meta.url),'utf8');}
function compile(source){return stripTypeScriptTypes(source,{mode:'transform'});}
const url=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
async function run(){
 const routes=url(compile(read('shared/constants/dashboard-routes')));
 const perms=url(compile(read('shared/authorization/constants/permissions.constants')));
 const {DASHBOARD_ROUTES:paths}=await import(routes);
 const {PERMISSIONS}=await import(perms);
 const source=compile(read('shared/constants/workspace-links'))
 .replace("'./dashboard-routes'",JSON.stringify(routes))
 .replace("'../authorization/constants/permissions.constants'",JSON.stringify(perms));
 const {availableWorkspaceLinks:links}=await import(url(source));
 const grants=Object.values(PERMISSIONS).flatMap(group=>Object.values(group));
 const roles=['admin','hr','manager','finance','teacher','student','parent'];
 // Run the project's guard with a minimal router and identity double.
 const guardSource=compile(read('shared/guards/role.guard')).replace(/^import .*?;$/gm,'').replace('export const roleGuard','const roleGuard');
 const guard=Function('DASHBOARD_ROUTES','inject','Router','AcademyAuthService',guardSource+'\nreturn roleGuard;');
 const Router={},Auth={};
 const router={createUrlTree:args=>args[0],parseUrl:path=>path};
 const as=role=>guard(paths,x=>x===Router?router:{currentUser:()=>role?{role}:null},Router,Auth);
 assert.equal(as(null)({data:{roles:['admin']}}),'/auth/login');
 assert.deepEqual(links(null,grants),[]);
 const config=read('feutures/dashboards.routes').replace(/\/\/.*$/gm,'').replace(/\s+/g,'');
 for(const role of roles){
  const child=paths[role].split('/').at(-1);
  const segment=config.split("path:'"+child+"',")[1]?.split('path:')[0]??'';
  assert(segment.includes('canActivate:[roleGuard]')&&segment.includes("roles:['"+role+"']"),'Dashboard route mismatch '+role);
  for(const target of roles)assert.equal(as(role)({data:{roles:[target]}}),role===target?true:paths[role],role+' -> '+target);
  for(const codes of [[],grants]){
   const visible=links(role,codes).map(x=>x.path);
   assert.equal(new Set(visible).size,visible.length,'Duplicate link '+role);
   assert.deepEqual(visible.filter(p=>Object.values(paths).includes(p)),[paths[role]]);
   assert(visible.includes('/account/security'));
   assert.equal(visible.includes('/teacher-management/student-feedback'),role==='student');
   assert.equal(visible.includes('/dashboards/students/my-courses'),role==='student');
   assert.equal(visible.includes('/teacher-management/my-documents'),role==='teacher');
   assert.equal(visible.includes('/dashboards/admin/security'),role==='admin');
   assert.equal(visible.includes('/teacher-management/complaints'),codes.length>0&&['admin','hr'].includes(role));
   assert.equal(visible.includes('/student-management/list'),codes.length>0&&['admin','hr','manager','finance'].includes(role));
  }
  console.log('PASS',role,'dashboard, role guard and navigation policy');
 }
 console.log('PASS 49 role pairs, anonymous redirect and 14 menu cases. No DOM rendered.');
}
run().catch(e=>{console.error('FAIL',e.message.slice(0,220));process.exitCode=1;});
