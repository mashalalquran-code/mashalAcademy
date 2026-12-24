import { Component, DestroyRef, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../shared/authorization/services/permission.service';
import { AcademyAuthService } from '../../../shared/services/academy-auth.service';
import { labels } from './office-labels';

type Row = Record<string,any>;
type Kind = 'courses'|'subjects'|'categories'|'levels'|'languages'|'qualifications'|'policy';
type Mode = 'add'|'edit'|'view'|'grant'|'revoke'|'history'|'check';
interface ResponseData { data:any; pagination?:{pages:number;total:number};hasMore?:boolean }
@Component({
  selector:'app-academic-office',standalone:true,imports:[FormsModule,DatePipe,JsonPipe],
  templateUrl:'./academic-office.html',styleUrl:'./academic-office.scss',
})
export class AcademicOffice {
  private http=inject(HttpClient);
  private destroy=inject(DestroyRef);
  private permissions=inject(PermissionService);
  private auth=inject(AcademyAuthService);
  private root=environment.apiUrl.replace(/\/+$/,'')+'/';
  @ViewChild('panel',{static:true}) panel!:ElementRef<HTMLDialogElement>;
  readonly mine=this.auth.role()==='teacher';
  readonly cards:Kind[]=['courses','subjects','categories','levels','languages'];
  readonly icons=['book-open','stack','folder','bar-chart','translate'];
  readonly limits=['minLessonMinutes','defaultLessonMinutes','maxLessonMinutes','maxGroupSize'];
  readonly names=['nameEn','namePs','nameFa'];
  readonly nums=['lessonCount','lessonMinutes','groupSize'];
  readonly loading=signal(false);
  readonly working=signal(false);
  readonly error=signal('');
  readonly notice=signal('');
  readonly dialogError=signal('');
  lang=0;
  tab:Kind=this.mine?'qualifications':'courses';
  mode:Mode='view';
  rows:Row[]=[]; total=0; page=1; pages=0; q=''; filter='';
  totals: Partial<Record<string, number>> = {};
  options:Record<string,Row[]>={};
  form:Row={}; policy:Row={}; preview:Row|null=null; impactPage=1; impactPages=0;
  selected:Row={}; records:Row[]=[]; historyPage=1; historyPages=0;
  teacherSearch=''; teachers:Row[]=[]; teacherOffset=0; more=false;
  checkResult:Row|null=null;
  courseOptions:Row[]=[];
  constructor(){
    const saved=localStorage.getItem('academy-office-lang');
    this.lang=saved==='1'?1:saved==='2'?2:0;
    void this.load();
  }
  t(key:string){return labels[key]?.[this.lang]??key;}
  setLang(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  title(x:Row){return x[this.names[this.lang]!]||x['nameEn']||x['code']||'—';}
  has(code:string){return this.permissions.hasPermission('academic.'+code);}
  get directory(){return this.permissions.hasPermission('teachers.read') && ['admin','hr'].includes(this.auth.role()??'');}
  get editable(){return !this.mine && this.has('catalog.manage');}
  get qual(){return this.tab==='qualifications';}
  get policyTab(){return this.tab==='policy';}
  get isCourse(){return this.tab==='courses';}
  get personalPath(){return this.mine?'qualifications/me':this.tab;}
  get combo(){
    if(this.mode==='grant')return ['subjectId','levelId','languageId'];
    if(this.isCourse)return ['subjectId','levelId'];
    return this.tab==='subjects'?['categoryId']:[];
  }
  get teacherLabel(){const f=this.form;return f['teacherName']||'';}
  private request(path:string,method='GET',body?:unknown){
    const url=this.root+(path.startsWith('teacher-directory')?'':'academic/')+path;
    return firstValueFrom(this.http.request<ResponseData>(method,url,{body}).pipe(timeout(30000),takeUntilDestroyed(this.destroy)));
  }
  private message(e:unknown){
    const status=e instanceof HttpErrorResponse?e.status:0;
    return this.t(status===409?(this.policyTab?'stale':'conflict'):status===400?'invalid':status===403?'denied':'failed');
  }
  private async all(path:string){
    const out:Row[]=[];
    for(let page=1;;page++){
      const r=await this.request(path+'?limit=100&page='+page);
      out.push(...r.data);
      if(page>=(r.pagination?.pages??1))return out;
    }
  }
  async load(page=1,full=true){
    if(this.loading())return;
    this.loading.set(true);this.error.set('');this.rows=[];this.pages=0;this.total=0;this.page=page;
    try{
      if(!this.mine && full){
        const keys=['categories','subjects','levels','languages'];
        const [lists,courses,pol]=await Promise.all([
          Promise.all(keys.map(k=>this.all(k))),this.request('courses?limit=1'),this.request('policy')
        ]);
        keys.forEach((key,i)=>{this.options[key]=lists[i]!;this.totals[key]=lists[i]!.length;});
        this.totals['courses']=courses.pagination?.total??0;this.policy={...pol.data};this.preview=null;
      }
      if(!this.policyTab){
        const params=new URLSearchParams({page:String(page),limit:'10'});
        if(this.q.trim())params.set('q',this.q.trim());
        if(this.filter)params.set(this.qual?'status':'isActive',this.filter);
        const r=await this.request(this.personalPath+'?'+params.toString());
        this.rows=r.data;this.total=r.pagination?.total??0;this.pages=r.pagination?.pages??0;
        if(!this.rows.length && this.pages>0 && page>this.pages){
          this.loading.set(false);await this.load(this.pages,false);
        }
      }
    }catch(e){this.error.set(this.message(e));}
    finally{this.loading.set(false);}
  }
  switchTo(k:Kind){
    if(this.loading()||this.working()||this.tab===k)return;
    this.tab=k;this.q='';this.filter='';this.notice.set('');this.preview=null;
    void this.load(1,k==='policy'||!!this.error());
  }
  choices(field:string){
    const key=field==='categoryId'?'categories':field.slice(0,-2)+'s';
    return (this.options[key]??[]).filter(x=>x['isActive']||x['id']===this.form[field]);
  }
  lookup(key:string,id:string){
    const found=this.options[key]?.find(r=>r['id']===id);
    return found?this.title(found):'—';
  }
  get languages(){
    return (this.options['languages']??[]).filter(x=>x['isActive']||this.form['languageIds']?.includes(x['id']));
  }
  toggleLanguage(id:string){
    const ids:string[]=this.form['languageIds'];
    this.form['languageIds']=ids.includes(id)?ids.filter(i=>i!==id):[...ids,id];
  }
  private async task(fn:()=>Promise<void>){
    if(this.working())return;
    this.working.set(true);this.dialogError.set('');this.notice.set('');
    try{await fn();}catch(e){
      if(this.panel.nativeElement.open)this.dialogError.set(this.message(e));
      else this.error.set(this.message(e));
    }finally{this.working.set(false);}
  }
  async open(mode:Mode,row:Row={}){
    this.mode=mode;this.selected=row;this.records=[];this.teachers=[];this.more=false;
    this.teacherSearch='';this.checkResult=null;this.courseOptions=[];this.dialogError.set('');
    this.form={isActive:true,sortOrder:0,lessonCount:1,groupSize:null,unlimited:true,lessonMinutes:this.policy['defaultLessonMinutes'],languageIds:[],requirements:[]};
    this.panel.nativeElement.showModal();
    await this.task(async()=>{
      if(mode==='history')await this.history(1);
      else if(mode==='view'||mode==='edit'){
        this.form=(await this.request(this.tab+'/'+row['id'])).data;
        if(this.isCourse)this.form['unlimited']=this.form['groupSize']===null;
      }else if(mode==='grant')await this.teachersPage(0);
      else if(mode==='check'){
        this.courseOptions=(await this.all('courses')).filter(c=>c['subjectId']===row['subjectId']&&c['levelId']===row['levelId']&&c['languageIds'].includes(row['languageId']));
      }
    });
  }
  async history(page:number){
    const path=this.policyTab?'policy':this.tab+'/'+this.selected['id'];
    const r=await this.request(path+'/history?limit=10&page='+page);
    this.records=r.data;this.historyPage=page;this.historyPages=r.pagination?.pages??1;
  }
  pageLog(page:number){void this.task(()=>this.history(page));}
  async teachersPage(offset:number){
    const r=await this.request('teacher-directory?limit=8&offset='+offset+'&search='+encodeURIComponent(this.teacherSearch.trim()));
    this.teachers=r.data;this.more=!!r.hasMore;this.teacherOffset=offset;
  }
  find(offset=0){void this.task(()=>this.teachersPage(offset));}
  choose(row:Row){
    this.form['teacherId']=row['userId'];
    this.form['teacherName']=row['firstName']+' '+row['lastName']+' · '+row['teacherCode'];
  }
  async check(){
    const x=this.selected;
    await this.task(async()=>{this.checkResult=(await this.request('qualifications/check/'+x['teacherId']+'/'+this.form['courseId']+'/'+x['languageId'])).data;});
  }
  private catalogBody(){
    const f=this.form;
    const body:Row={code:f['code']?.trim(),nameEn:f['nameEn']?.trim(),namePs:f['namePs']?.trim()||null,
      nameFa:f['nameFa']?.trim()||null,sortOrder:f['sortOrder'],isActive:f['isActive']};
    for(const k of this.combo)body[k]=f[k];
    if(this.isCourse){
      for(const k of this.nums)body[k]=f[k];
      if(f['unlimited'])body['groupSize']=null;
      else if(f['groupSize']==null)throw new Error('Capacity required');
      body['languageIds']=f['languageIds'];
      body['requirements']=f['requirements'].map((r:Row)=>({textEn:r['textEn']?.trim(),textPs:r['textPs']?.trim()||null,textFa:r['textFa']?.trim()||null,isRequired:r['isRequired']}));
    }
    return body;
  }
  async save(){
    const f=this.form;
    if(this.working())return;
    if(this.mode==='grant'&&!f['teacherId']||this.isCourse&&!f['languageIds']?.length){
      this.dialogError.set(this.t('invalid'));return;
    }
    if(!window.confirm(this.t('confirm')))return;
    await this.task(async()=>{
      if(this.mode==='grant'){
        await this.request('qualifications','POST',{teacherId:f['teacherId'],subjectId:f['subjectId'],levelId:f['levelId'],languageId:f['languageId'],reason:f['reason']});
      }else if(this.mode==='revoke'){
        await this.request('qualifications/'+this.selected['id']+'/revoke','POST',{reason:f['reason']});
      }else{
        const edit=this.mode==='edit';
        await this.request(this.tab+(edit?'/'+this.selected['id']:''),edit?'PATCH':'POST',this.catalogBody());
      }
      this.panel.nativeElement.close();this.notice.set(this.t('saved'));
      if(['add','grant'].includes(this.mode)){this.q='';this.filter='';}
      await this.load(['add','grant'].includes(this.mode)?1:this.page);
    });
  }
  policyBody(){
    const body:Row={version:this.policy['version']};
    for(const k of this.limits)body[k]=this.policy[k];
    return body;
  }
  review(page=1){
    this.error.set('');
    void this.task(async()=>{
      const r=await this.request('policy/preview?page='+page+'&limit=10','POST',this.policyBody());
      this.preview=r.data;this.impactPage=page;this.impactPages=r.pagination?.pages??1;
    });
  }
  commit(){
    if(!this.preview?.['changedFields']?.length||!window.confirm(this.t('confirm')))return;
    this.error.set('');
    void this.task(async()=>{
      this.policy=(await this.request('policy','PATCH',this.policyBody())).data;
      this.preview=null;this.notice.set(this.t('saved'));
    });
  }
}
