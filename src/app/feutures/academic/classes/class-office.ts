import { Component, DestroyRef, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../shared/authorization/services/permission.service';
import { words } from './class-labels';

type Tab='classes'|'roster'|'calendar';
type Mode='create'|'edit'|'lesson'|'enroll'|'transfer'|'cancelLesson';
type Item=Record<string,any>;
type Result={data:any;pagination?:{pages?:number;total:number;hasNext?:boolean};hasMore?:boolean};
const iso=(d:Date)=>d.toISOString().slice(0,10);
function offset(day:string,n:number){
  const d=new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+n);
  return iso(d);
}
function today(zone:string){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
@Component({
  selector:'app-class-office',standalone:true,imports:[FormsModule],
  templateUrl:'./class-office.html',styleUrls:['./class-office.scss','./class-controls.scss'],
})
export class ClassOffice {
  private http=inject(HttpClient);
  private permissions=inject(PermissionService);
  private destroy=inject(DestroyRef);
  private root=environment.apiUrl.replace(/\/+$/,'')+'/';
  @ViewChild('panel',{static:true}) dialog!:ElementRef<HTMLDialogElement>;
  busy=signal(false);
  error=signal('');notice=signal('');problem=signal('');
  lang=['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0');
  zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  zones=Array.from(new Set<string>(['UTC','Asia/Kabul',this.zone,...((Intl as any).supportedValuesOf?.('timeZone')??[])]));
  date=today(this.zone);
  tab:Tab='classes';mode:Mode='create';
  statuses=['','open','draft','closed'];
  totals:Partial<Record<string,number>>={};
  page=1;pages=0;total=0;query='';status='';
  rows:Item[]=[];group:Item|null=null;current:Item={};form:Item={};
  courses:Item[]=[];languages:Item[]=[];targets:Item[]=[];
  people:Item[]=[];term='';personPage=1;more=false;person:Item|null=null;
  days:number[]=[];plan:Item|null=null;private reviewed='';
  constructor(){if(this.lang<0)this.lang=0;void this.load();}
  t(k:string){return words[k]?.[this.lang]??words[k]?.[0]??k;}
  has(k:string){return this.permissions.hasPermission('academic.'+k);}
  get editor(){return this.has('classes.manage')&&this.has('catalog.read')&&this.has('qualifications.read')&&this.permissions.hasPermission('teachers.read');}
  get admit(){return this.has('enrollments.manage')&&this.permissions.hasPermission('students.read');}
  get editing(){return this.mode==='create'||this.mode==='edit';}
  get course(){return this.courses.find(x=>x['id']===this.form['courseId']);}
  get offered(){return this.languages.filter(x=>this.course?.['languageIds']?.includes(x['id']));}
  get locale(){return ['en-GB','ps-AF','fa-AF'][this.lang]??'en-GB';}
  get week(){
    const first=offset(this.date,-((new Date(this.date+'T00:00:00Z').getUTCDay()+6)%7));
    return Array.from({length:7},(_,i)=>offset(first,i));
  }
  format(d:string,weekday=false){
    return new Intl.DateTimeFormat(this.locale,{timeZone:'UTC',calendar:'gregory',...(weekday?{weekday:'short' as const}:{month:'short' as const,day:'numeric' as const})}).format(new Date(d+'T00:00:00Z'));
  }
  title(x:Item){return x[['nameEn','namePs','nameFa'][this.lang]??'nameEn']||x['nameEn']||x['code'];}
  courseTitle(x:Item){return x[['courseName','courseNamePs','courseNameFa'][this.lang]??'courseName']||x['courseName'];}
  name(x:Item){return [x['firstName'],x['lastName']].filter(Boolean).join(' ');}
  future(x:Item){return Date.parse(x['startsAt'])>Date.now();}
  full(x:Item){return x['capacity']!=null&&x['activeStudents']>=x['capacity'];}
  language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  private api(path:string,method='GET',body?:unknown){
    const url=this.root+(/^(students|teacher-directory)\?/.test(path)?'':'academic/')+path;
    return firstValueFrom(this.http.request<Result>(method,url,{body}).pipe(timeout(30000),takeUntilDestroyed(this.destroy)));
  }
  private async all(path:string){
    const rows:Item[]=[];
    for(let i=1;;i++){
      const r=await this.api(path+(path.includes('?')?'&':'?')+'limit=100&page='+i);
      rows.push(...r.data);
      if(i>=(r.pagination?.pages??1))return rows;
    }
  }
  private message(e:unknown){
    if(!(e instanceof HttpErrorResponse))return e instanceof Error?e.message:this.t('failed');
    const text=e.error?.message;
    if(e.status===403)return this.t('denied');
    if(e.status===400||e.status===409||e.status===404){
      const info=e.error?.issues?.[0]?.issue??e.error?.reasons?.[0]??text;
      return typeof info==='string'?this.t(info):this.t('invalid');
    }
    return this.t('failed');
  }
  private async run(job:()=>Promise<void>){
    if(this.busy())return;
    this.busy.set(true);this.error.set('');this.notice.set('');this.problem.set('');
    try{await job();}
    catch(e){
      if(this.dialog?.nativeElement.open)this.problem.set(this.message(e));
      else this.error.set(this.notice()?this.t('refreshFailed'):this.message(e));
    }finally{this.busy.set(false);}
  }
  private async fetchPage(page:number,counts=false){
    this.rows=[];this.pages=0;this.total=0;this.page=page;
    const p=new URLSearchParams({limit:'12',page:String(page)});
    if(this.tab==='calendar'){
      p.set('from',this.date);p.set('to',this.date);p.set('timeZone',this.zone);
    }else{
      if(this.query.trim())p.set('q',this.query.trim());
      if(this.status)p.set('status',this.status);
    }
    if(this.group)p.set('classId',this.group['id']);
    const endpoint=this.tab==='calendar'?'timetable':this.tab==='roster'?'enrollments':'classes';
    const [result]=await Promise.all([this.api(endpoint+'?'+p),counts?this.counts():Promise.resolve()]);
    this.pages=result.pagination?.pages??1;
    if(page>1&&page>this.pages){await this.fetchPage(Math.max(1,this.pages));return;}
    this.rows=result.data;this.total=result.pagination?.total??0;
  }
  private async counts(){
    const items=await Promise.all(this.statuses.map(s=>this.api('classes?limit=1'+(s?'&status='+s:''))));
    this.statuses.forEach((s,i)=>this.totals[s]=items[i]?.pagination?.total??0);
  }
  load(page=1,counts=true){return this.run(()=>this.fetchPage(page,counts));}
  go(tab:Tab,group:Item|null=null,status=''){
    if(this.busy())return;
    this.tab=tab;this.group=group;this.status=status;this.query='';
    void this.load(1,tab==='classes');
  }
  pickDate(day:string){
    if(day&&/^\d{4}-\d\d-\d\d$/.test(day)&&!this.busy()){this.date=day;void this.load(1,false);}
  }
  shift(n:number){this.pickDate(n?offset(this.date,n):today(this.zone));}
  changeZone(zone:string){this.zone=zone;void this.load(1,false);}
  private async done(created=false){
    if(this.dialog.nativeElement.open)this.dialog.nativeElement.close();this.notice.set(this.t('saved'));
    if(this.group)this.group=(await this.api('classes/'+this.group['id'])).data;
    await this.fetchPage(created?1:this.page,true);
  }
  action(x:Item,kind:'publish'|'finish'|'withdraw'|'complete'){
    const change=kind==='publish'||kind==='finish';
    const path=change?'classes/'+x['id']+(kind==='publish'?'/open':'/close'):'enrollments/'+x['id']+'/'+kind;
    if(!window.confirm(this.t(kind)+' · '+(change?x['code']:x['studentName']+' · '+x['classCode'])+'?'))return;
    void this.run(async()=>{
      await this.api(path,'POST',change?{version:x['version']}:{});
      await this.done();
    });
  }
  open(mode:Mode,x:Item={}){
    if(this.busy())return;
    this.mode=mode;this.current=x;this.plan=null;this.person=null;this.people=[];this.term='';this.more=false;
    this.courses=[];this.languages=[];this.targets=[];this.days=[];this.personPage=1;
    this.form={code:'',courseId:'',languageId:'',unlimited:true,capacity:null,target:'',reason:'',
      zone:this.zone,startDate:this.tab==='calendar'?this.date:today(this.zone),localTime:'',repeat:false,endDate:''};
    this.dialog.nativeElement.showModal();this.dialog.nativeElement.scrollTop=0;
    void this.run(async()=>{
      if(this.editing){
        [this.courses,this.languages]=await Promise.all([this.all('courses?isActive=true'),this.all('languages?isActive=true')]);
        if(mode==='edit'){
          Object.assign(this.form,{code:x['code'],courseId:x['courseId'],languageId:x['languageId'],capacity:x['capacity'],unlimited:x['capacity']==null});
          if(this.offered.some(l=>l['id']===x['languageId'])){
            await this.checkTeacher({userId:x['teacherId'],firstName:x['teacherName'],teacherCode:x['teacherCode']});
          }
        }
      }else if(mode==='transfer'){
        const list=await this.all('classes?status=open&courseId='+x['courseId']);
        this.targets=list.filter(g=>g['id']!==x['classId']&&!this.full(g));
      }else if(mode==='enroll')await this.lookup(1);
    });
  }
  changeCourse(id:string){
    this.form['courseId']=id;this.form['languageId']='';this.form['capacity']=this.course?.['groupSize']??null;
    this.form['unlimited']=this.form['capacity']==null;
    this.pickLanguage(this.offered.length===1?this.offered[0]?.['id']:'');
  }
  pickLanguage(id:string){
    this.form['languageId']=id;this.person=null;this.people=[];this.more=false;this.term='';this.personPage=1;
    if(id)this.search();
  }
  eligible(x:Item){return this.editing||(x['status']==='active'&&x['isActive']&&x['emailVerified']&&x['accountActive']);}
  private async lookup(n:number){
    this.people=[];this.more=false;
    const s=encodeURIComponent(this.term.trim());
    const path=this.editing?'teacher-directory?limit=8&offset='+((n-1)*8)+'&search='+s:'students?status=active&limit=8&page='+n+(s?'&search='+s:'');
    const res=await this.api(path);
    this.people=res.data;this.personPage=n;this.more=!!(res.hasMore||res.pagination?.hasNext);
  }
  search(n=1){void this.run(()=>this.lookup(n));}
  private async checkTeacher(x:Item){
    this.person=null;
    const r=await this.api('qualifications/check/'+x['userId']+'/'+this.form['courseId']+'/'+this.form['languageId']);
    if(!r.data.canReceiveNewStudents)throw new Error(r.data.reasons.map((k:string)=>this.t(k)).join(' · ')||this.t('denied'));
    this.person=x;
  }
  choose(x:Item){
    if(this.editing)void this.run(()=>this.checkTeacher(x));
    else if(this.eligible(x))this.person=x;
  }
  toggle(n:number){this.days=this.days.includes(n)?this.days.filter(d=>d!==n):[...this.days,n];this.plan=null;}
  private schedule(){
    const f=this.form;
    if(f['repeat']&&!this.days.length)throw new Error(this.t('selectDay'));
    return {classId:this.current['id'],timeZone:f['zone'],startDate:f['startDate'],localTime:f['localTime'],
      ...(f['repeat']?{endDate:f['endDate'],weekdays:this.days}:{})};
  }
  save(){
    void this.run(async()=>{
      const f=this.form,x=this.current;
      if(this.editing){
        if(!this.person||!this.offered.some(l=>l['id']===f['languageId'])||(!f['unlimited']&&!f['capacity']))throw new Error(this.t('invalid'));
        const edit=this.mode==='edit';
        await this.api(edit?'classes/'+x['id']:'classes',edit?'PUT':'POST',{
          code:f['code'].trim(),teacherId:this.person['userId'],courseId:f['courseId'],languageId:f['languageId'],
          capacity:f['unlimited']?null:f['capacity'],...(edit?{version:x['version']}:{})});
        if(!edit){this.status='';this.query='';this.tab='classes';this.group=null;}
      }else if(this.mode==='lesson'){
        const payload=this.schedule();
        if(!this.plan?.['canSave']||this.reviewed!==JSON.stringify(payload)){
          this.plan=(await this.api('timetable/preview','POST',payload)).data;
          this.reviewed=JSON.stringify(payload);return;
        }
        const first=this.plan!['slots'][0].local.slice(0,10);
        this.plan=null;
        await this.api('timetable','POST',payload);
        this.tab='calendar';this.group=x;this.query='';this.status='';this.page=1;
        this.zone=payload.timeZone;this.date=first;
      }else if(this.mode==='cancelLesson'){
        await this.api('timetable/'+x['id']+'/cancel','POST',{reason:f['reason']});
      }else if(this.mode==='transfer'){
        await this.api('enrollments/'+x['id']+'/transfer','POST',{classId:f['target']});
      }else{
        if(!this.person)throw new Error(this.t('invalid'));
        await this.api('enrollments','POST',{classId:x['id'],studentId:this.person['userId']});
        this.tab='roster';this.group=x;this.status='active';this.query='';this.page=1;
      }
      await this.done(this.mode==='create');
    });
  }
}
