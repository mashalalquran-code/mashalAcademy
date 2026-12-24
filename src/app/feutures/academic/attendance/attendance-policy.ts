import {Component,DestroyRef,inject,signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {words} from '../classes/class-labels';

const captions:Record<string,string[]>={
  ...words,
  heading:['Attendance settings','د حاضرۍ تنظیمات','تنظیمات حاضری'],
  version:['Version','نسخه','نسخه'],
  lateMinutes:['Late after (minutes)','د ناوخته راتګ مهلت په دقیقو','مهلت تأخیر به دقیقه'],
  minimumAttendance:['Minimum attendance (%)','د حاضرۍ لږ تر لږه سلنه','حداقل فیصدی حاضری'],
  studentAbsences:['Student warning after absences','د زده‌کوونکي د خبرتیا لپاره د غیرحاضریو شمېر','تعداد غیابت برای هشدار شاگرد'],
  teacherAbsences:['Teacher warning after absences','د استاد د خبرتیا لپاره د غیرحاضریو شمېر','تعداد غیابت برای هشدار استاد'],
  correctionHours:['Correction window (hours)','د سمون موده په ساعتونو','مهلت اصلاح به ساعت'],
  minimumParticipation:['Minimum lesson participation (%)','په درس کې د ګډون لږ تر لږه سلنه','حداقل فیصدی اشتراک در درس'],
  earlyEndMinutes:['Early finish tolerance (minutes)','د وختي پای اجازه په دقیقو','مهلت پایان زودهنگام به دقیقه'],
  endGraceMinutes:['End button grace after class (minutes)','د درس وروسته د پای تڼۍ مهلت په دقیقو','مهلت ثبت پایان بعد از درس به دقیقه'],
  warningDays:['Warning window (days, 1–3650)','د خبرتیا موده په ورځو (۱–۳۶۵۰)','دوره هشدار به روز (۱–۳۶۵۰)'],
  teacherLateCount:['Teacher warning after late marks','د استاد د خبرتیا لپاره د ځنډونو شمېر','تعداد تأخیر برای هشدار استاد'],
  guide:['Set a warning count to zero to disable it. Other lesson rules apply to future lessons.',
    'د خبرتیا د بندولو لپاره یې شمېر صفر کړئ. د درس نور اصول راتلونکو درسونو ته پلي کېږي.',
    'برای توقف هشدار تعداد آن را صفر کنید. سایر قواعد برای درس‌های آینده است.'],
  scope:['Warning changes recalculate the whole selected period, including existing marks, within the next scan.',
    'په راتلونکې کتنه کې د ټاکلې مودې پخوانۍ حاضري هم د خبرتیا په نوي حساب کې شاملېږي.',
    'در بررسی بعدی، حاضری ثبت شده در تمام دوره انتخابی با قواعد جدید هشدار محاسبه می‌شود.'],
  resetValues:['Undo edits','بدلونونه بېرته واړوئ','لغو تغییرات'],
  reasonText:['Why are you changing this policy?','دا پالیسي ولې بدلوئ؟','چرا پالیسی را تغییر می‌دهید؟'],
  changes:['Review changes','بدلونونه وګورئ','بررسی تغییرات'],
  historyError:['Could not load history','مخینه را نه غله','تاریخچه بار نشد'],
};
const keys=['lateMinutes','minimumAttendance','studentAbsences','teacherAbsences','correctionHours','minimumParticipation','earlyEndMinutes','endGraceMinutes','warningDays','teacherLateCount'] as const;
type Key=typeof keys[number];
type Values=Record<Key,number>;
type Policy=Values&{version:number;createdAt:string;actorUsername?:string|null;reason:string};
interface Result{data:Policy;bounds:Values}
@Component({
  selector:'app-attendance-policy',standalone:true,imports:[FormsModule,DatePipe],
  templateUrl:'./attendance-policy.html',styleUrl:'./attendance-policy.scss'
})
export class AttendancePolicy {
  private http=inject(HttpClient);
  private destroy=inject(DestroyRef);
  private url=environment.apiUrl.replace(/\/+$/,'')+'/academic/attendance-policy';
  fields=keys;
  lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
  active=signal<Policy|null>(null);
  form:Partial<Record<Key,number|null>>={};
  bounds!:Values;
  reason='';
  busy=signal(false);
  error=signal('');
  saved=signal(false);
  versions=signal<Policy[]>([]);
  historyFailed=signal(false);
  page=1;more=false;
  constructor(){void this.load();}
  t(k:string){return captions[k]?.[this.lang]??k;}
  language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  get changed(){return keys.filter(k=>this.form[k]!==this.active()?.[k]);}
  reset(){
    const p=this.active();
    if(p)for(const k of keys)this.form[k]=p[k];
    this.reason='';this.saved.set(false);
  }
  private accept(r:Result){this.bounds=r.bounds;this.active.set(r.data);this.reset();}
  private async fetchHistory(page:number){
    this.historyFailed.set(false);
    try{
      const r=await firstValueFrom(this.http.get<{data:Policy[];hasMore:boolean}>(this.url+'/history',{params:{page,limit:5}})
        .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
      this.page=page;this.more=r.hasMore;this.versions.set(r.data);
    }catch{this.historyFailed.set(true);this.versions.set([]);}
  }
  async history(page:number){
    if(this.busy())return;
    this.busy.set(true);
    try{await this.fetchHistory(page);}finally{this.busy.set(false);}
  }
  async load(){
    if(this.busy()||(this.active()&&this.changed.length&&!window.confirm(this.t('resetValues')+'?')))return;
    this.busy.set(true);this.error.set('');this.saved.set(false);
    try{
      this.accept(await firstValueFrom(this.http.get<Result>(this.url).pipe(timeout(20000),takeUntilDestroyed(this.destroy))));
      await this.fetchHistory(1);
    }catch(e){this.error.set(this.t(e instanceof HttpErrorResponse&&e.status===403?'denied':'failed'));}
    finally{this.busy.set(false);}
  }
  async save(){
    const p=this.active();
    if(!p||this.busy()||!this.changed.length||!this.reason.trim())return;
    if(!window.confirm(this.t('confirm')))return;
    const body:Record<string,unknown>={version:p.version,reason:this.reason.trim()};
    for(const k of this.changed)body[k]=this.form[k];
    this.busy.set(true);this.error.set('');this.saved.set(false);
    try{
      this.accept(await firstValueFrom(this.http.patch<Result>(this.url,body).pipe(timeout(20000),takeUntilDestroyed(this.destroy))));
      this.saved.set(true);
      await this.fetchHistory(1);
    }catch(e){
      const status=e instanceof HttpErrorResponse?e.status:0;
      this.error.set(this.t(status===409?'stale':status===400?'invalid':status===403?'denied':'failed'));
    }finally{this.busy.set(false);}
  }
}
