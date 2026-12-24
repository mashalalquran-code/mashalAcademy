import {Component,DestroyRef,effect,inject,input,signal,untracked} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {HttpClient,HttpParams} from '@angular/common/http';
import {forkJoin,timeout,firstValueFrom,type Subscription} from 'rxjs';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
import {words} from '../classes/class-labels';

interface Course {
  classId:string;classCode:string;nameEn:string;namePs?:string|null;nameFa?:string|null;
}
interface Group extends Course {
  languageEn:string;languagePs?:string|null;languageFa?:string|null;
  activeStudents?:number;capacity?:number|null;teacherName?:string;
}
interface Lesson extends Course {
  runStatus:string;startedLate?:boolean;endedEarly?:boolean;elapsedSeconds?:number|null;scheduledSeconds?:number|null;
  id:string;startsAt:string;endsAt:string;localStart:string;localEnd:string;
}
interface Page<T>{data:T[];pagination:{pages:number;total:number}}
const text:Record<string,string[]>={
  ...words,
  my:['My classes','زما ټولګي','صنف‌های من'],
  teaching:['Classes I teach','زما تدریسي ټولګي','صنف‌های تدریسی من'],
  learning:['Classes I attend','زما درسي ټولګي','صنف‌های درسی من'],
  upcoming:['Upcoming lessons','راتلونکي درسونه','درس‌های آینده'],
  current:['In progress','روان درس','در حال برگزاری'],
  ended:['Ended','پای ته رسېدلی','پایان یافته'],
  nextLesson:['Next lesson','راتلونکی درس','درس بعدی'],
  none:['No lessons scheduled for this selection.','د دې ټاکنې لپاره درس نشته.','برای این انتخاب درسی ثبت نشده است.'],
  noClasses:['No open classes assigned.','پرانیستی ټولګی نه لرئ.','صنف باز ندارید.'],
  inMinutes:['Minutes until start','تر پیل پورې دقیقې','دقیقه تا آغاز'],
  openCalendar:['View my timetable','زما مهال‌وېش وګورئ','دیدن تقسیم اوقات من'],
  reset:['All upcoming','ټول راتلونکي درسونه','همه درس‌های آینده'],
  date:['Date','نېټه','تاریخ'],
  zoneLabel:['Display times in','د وخت ښودلو سیمه','نمایش ساعت به وقت'],
};
@Component({
  selector:'app-my-classes',standalone:true,imports:[FormsModule,RouterLink],
  templateUrl:'./my-classes.html',styleUrl:'./my-classes.scss'
})
export class MyClasses {
  readonly compact=input(false);
  readonly reload=input(0);
  readonly auth=inject(AcademyAuthService);
  private readonly http=inject(HttpClient);
  private readonly root=environment.apiUrl.replace(/\/+$/,'')+'/academic/';
  private request?:Subscription;
  private destroy=inject(DestroyRef);
  saving=signal(false);
  runError=signal(false);
  private zoneKey='';
  private identity='';
  private local=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  readonly zones=Array.from(new Set<string>(['UTC','Asia/Kabul',this.local,...((Intl as any).supportedValuesOf?.('timeZone')??[])]));
  zone=this.local;
  lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
  day='';
  selected:Group|null=null;
  groupPage=1;lessonPage=1;
  groups=signal<Page<Group>|null>(null);
  lessons=signal<Page<Lesson>|null>(null);
  now=signal(Date.now());
  busy=signal(false);
  failed=signal(false);

  constructor(){
    const timer=setInterval(()=>{
      this.now.set(Date.now());
      if(!this.saving()&&!this.busy()&&!this.failed()&&this.lessons()?.data.some(l=>
        ['ready','running','awaitingEnd'].includes(l.runStatus)||
        (l.runStatus==='scheduled'&&Date.parse(l.startsAt)<=this.now()+30000)||
        (!this.day&&Date.parse(l.endsAt)<=this.now())))this.load(true);
    },30000);
    inject(DestroyRef).onDestroy(()=>{clearInterval(timer);this.request?.unsubscribe();});
    effect(()=>{
      const user=this.auth.currentUser();
      this.reload();this.compact();
      untracked(()=>{
        const id=user&&(user.role==='student'||user.role==='teacher')?user.role+':'+user.id:'';
        if(this.identity!==id){
          this.request?.unsubscribe();this.busy.set(false);this.failed.set(false);this.groups.set(null);this.lessons.set(null);
          this.runError.set(false);this.identity=id;this.day='';this.selected=null;this.groupPage=1;this.lessonPage=1;
          this.zoneKey='academy-timezone:'+id;
          const saved=localStorage.getItem(this.zoneKey);
          this.zone=saved&&this.zones.includes(saved)?saved:this.local;
        }
        if(id)this.load();
      });
    });
  }

  t(key:string){return text[key]?.[this.lang]??text[key]?.[0]??key;}
  title(x:Course){return (this.lang===1?x.namePs:this.lang===2?x.nameFa:x.nameEn)||x.nameEn;}
  language(g:Group){return (this.lang===1?g.languagePs:this.lang===2?g.languageFa:g.languageEn)||g.languageEn;}
  setLang(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  status(l:Lesson){return l.runStatus==='scheduled'?'nextLesson':l.runStatus;}
  canEnd(l:Lesson){return l.runStatus==='running'||l.runStatus==='awaitingEnd';}
  async mark(l:Lesson){
    if(this.auth.role()!=='teacher'||this.saving()||this.busy())return;
    const end=this.canEnd(l);
    if(!end&&l.runStatus!=='ready')return;
    if(end&&!window.confirm(this.t('endRun')+' · '+l.classCode+'?'))return;
    this.saving.set(true);this.runError.set(false);
    this.request?.unsubscribe();this.busy.set(false);
    try{
      await firstValueFrom(this.http.post(this.root+'lessons/'+l.id+(end?'/end':'/start'),{})
        .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
      if(end&&!this.day){this.day=l.localStart.slice(0,10);this.lessonPage=1;}
    }catch{this.runError.set(true);}
    finally{
      this.saving.set(false);
      if(!this.destroy.destroyed)this.load();
    }
  }
  minutes(l:Lesson){return Math.max(0,Math.ceil((Date.parse(l.startsAt)-this.now())/60000));}
  today(){
    const d=new Intl.DateTimeFormat('sv-SE',{timeZone:this.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    this.setDay(d);
  }
  setDay(value:string){this.day=value||'';this.lessonPage=1;this.load();}
  setZone(value:string){this.zone=value;localStorage.setItem(this.zoneKey,value);this.lessonPage=1;this.load();}
  choose(g:Group|null){this.selected=g;this.lessonPage=1;this.day='';this.load();}
  move(group:boolean,delta:number){
    if(group)this.groupPage+=delta;
    else this.lessonPage+=delta;
    this.load();
  }
  load(quiet=false){
    if(!this.identity)return;
    this.request?.unsubscribe();
    this.busy.set(!quiet);this.failed.set(false);
    const size=this.compact()?1:6;
    let params=new HttpParams().set('timeZone',this.zone).set('page',this.lessonPage).set('limit',size);
    if(this.selected)params=params.set('classId',this.selected.classId);
    if(this.day)params=params.set('from',this.day).set('to',this.day);
    this.request=forkJoin({
      classes:this.http.get<Page<Group>>(this.root+'classes/me',{params:{limit:size,page:this.groupPage}}),
      schedule:this.http.get<Page<Lesson>>(this.root+'timetable/me',{params})
    }).pipe(timeout(30000)).subscribe({
      next:({classes,schedule})=>{
        if(this.groupPage>Math.max(1,classes.pagination.pages)||this.lessonPage>Math.max(1,schedule.pagination.pages)){
          this.groupPage=1;this.lessonPage=1;this.load();return;
        }
        this.now.set(Date.now());this.groups.set(classes);this.lessons.set(schedule);this.busy.set(false);
      },
      error:()=>{this.groups.set(null);this.lessons.set(null);this.failed.set(true);this.busy.set(false);}
    });
  }
}
