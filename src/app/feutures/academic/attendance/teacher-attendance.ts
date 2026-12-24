import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
import {PermissionService} from '../../../shared/authorization/services/permission.service';
import {words} from '../classes/class-labels';

interface Lesson {
  id:string;teacherCode:string;teacherName:string;classCode:string;
  nameEn:string;namePs?:string;nameFa?:string;planned:string;finish:string;actual:string|null;stopped:string|null;
  elapsedSeconds:number|null;scheduledSeconds:number|null;runStatus:string;startedLate:boolean|null;
  endedEarly:boolean|null;short:boolean|null;minimumParticipation:number;version:number;status:string;
  verificationNote?:string;reviewer?:string;verifiedAt?:string;
}
interface Report{stats:Record<string,number|null>;data:Lesson[];page:number;pages:number}
const messages:Record<string,string[]>={
 ...words,
 heading:['Teacher attendance','د استادانو حاضري','حاضری استادان'],
 own:['My teaching record','زما د تدریس راپور','گزارش تدریس من'],
 month:['Month','میاشت','ماه'],pending:['Awaiting review','تایید ته منتظر','در انتظار بررسی'],
 rate:['Verified attendance','تایید شوې حاضري','حاضری تأییدشده'],
 total:['Lessons for review','د کتنې وړ درسونه','درس‌های قابل بررسی'],
 present:['Present','حاضر','حاضر'],absent:['Absent','غیرحاضر','غایب'],excused:['Excused','موجه غیرحاضري','غیابت موجه'],
 late:['Late','ناوخته','ناوقت'],left_early:['Left early','وختي وتلی','خروج زودهنگام'],
 attended:['Verified participation','تایید شوی ګډون','اشتراک تأیید شده'],
 hours:['Recorded in class time (h)','د درس په وخت کې ثبت شوي ساعتونه','ساعات ثبت شده در وقت درس'],
 review:['Review','کتنه','بررسی'],decision:['Record decision','پرېکړه ثبت کړئ','ثبت تصمیم'],
 planned:['Scheduled time','ټاکلی وخت','وقت تعیین شده'],actual:['Recorded time','ثبت شوی وخت','وقت ثبت شده'],
 note:['Internal review note','د دفتر یادښت','یادداشت داخلی'],
 below:['Below participation threshold','ګډون له ټاکلي حد کم دی','اشتراک کمتر از حد تعیین شده'],
 locked:['Already reviewed. Refresh the report.','پرېکړه شوې، راپور تازه کړئ.','قبلاً بررسی شده، گزارش را تازه کنید.'],
 confirmReview:['Save final decision? No direct edits.','وروستۍ پرېکړه ثبتوئ؟ مستقیم سمون نه لري.','تصمیم نهایی ثبت شود؟ ویرایش مستقیم ندارد.'],
 counts:['Monthly totals include all statuses matching the search. The status filter changes the list only.',
 'میاشتنۍ شمېرې د لټون ټول حالتونه رانغاړي. د حالت فلټر یوازې لېست بدلوي.',
 'مجموع ماهانه همه وضعیت‌های مطابق جستجو را شامل می‌شود. فیلتر وضعیت تنها فهرست را تغییر می‌دهد.'],
 manual:['Time logs are separate from verified attendance. The rate excludes pending and excused lessons.',
 'د وخت ثبت او تایید شوې حاضري جلا دي. موجه او ناتایید شوي درسونه په سلنه کې نه شمېرل کېږي.',
 'ثبت زمان از حاضری تأیید شده جدا است. موارد موجه و در انتظار بررسی در فیصدی شامل نیستند.']
};
@Component({
 selector:'app-teacher-attendance',standalone:true,imports:[FormsModule,DatePipe],
 templateUrl:'./teacher-attendance.html',styleUrl:'./teacher-attendance.scss'
})
export class TeacherAttendance {
  private auth=inject(AcademyAuthService);
  private permissions=inject(PermissionService);
  private http=inject(HttpClient);
  private destroy=inject(DestroyRef);
  private root=environment.apiUrl.replace(/\/+$/,'')+'/academic/teacher-attendance';
  readonly mine=this.auth.role()==='teacher';
  get canReview(){return !this.mine&&this.permissions.hasPermission('academic.teacher-attendance.verify');}
  lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
  zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  zones=Array.from(new Set<string>(['UTC','Asia/Kabul',this.zone,...((Intl as any).supportedValuesOf?.('timeZone')??[])]));
  month=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',timeZone:this.zone}).format(new Date()).slice(0,7);
  choices=['present','late','left_early','absent','excused'];
  metrics=['total','pending','rate','hours','attended','absent','excused','lateStart','earlyEnd','missed','needsReview'];
  query='';status='';decision='';reason='';
  selected:Lesson|null=null;
  report=signal<Report|null>(null);
  busy=signal(false);error=signal('');saved=signal(false);
  constructor(){void this.load();}
  t(k:string){return messages[k]?.[this.lang]??k;}
  language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  title(r:Lesson){return (this.lang===1?r.namePs:this.lang===2?r.nameFa:r.nameEn)||r.nameEn;}
  minutes(n:number|null){return n===null?'—':(n/60).toFixed(1);}
  metric(s:Report['stats'],k:string){
    if(k==='hours')return ((s['seconds']??0)/3600).toFixed(2);
    if(k==='rate')return s['rate']==null?'—':s['rate']+'%';
    const map:Record<string,string>={lateStart:'late',earlyEnd:'early',needsReview:'incomplete'};
    return s[map[k]??k]??0;
  }
  choose(r:Lesson|null){this.selected=r;this.reason='';this.decision='';this.saved.set(false);this.error.set('');}
  clear(){this.report.set(null);this.saved.set(false);this.error.set('');}
  async load(page=1,save=false){
    if(this.busy()||!this.month)return;
    const row=this.selected;
    if(save&&(!row||!this.canReview||!this.reason.trim()||!this.choices.includes(this.decision)||
      !window.confirm(row.teacherName+' · '+row.classCode+' · '+row.planned+'\n'+this.t(this.decision)+' — '+this.t('confirmReview'))))return;
    this.busy.set(true);this.error.set('');this.saved.set(false);
    try{
      if(save&&row){
        await firstValueFrom(this.http.post(this.root+'/'+row.id+'/verify',{status:this.decision,reason:this.reason.trim()})
          .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
        this.selected=null;this.saved.set(true);
      }
      const params:Record<string,string>={month:this.month,timeZone:this.zone,page:String(page),limit:'15'};
      if(this.query.trim())params['q']=this.query.trim();
      if(this.status)params['status']=this.status;
      const get=()=>firstValueFrom(this.http.get<Report>(this.root+(this.mine?'/me':''),{params})
        .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
      let result=await get();
      if(page>1&&!result.data.length){params['page']='1';result=await get();}
      this.report.set(result);
    }catch(e){
      const code=e instanceof HttpErrorResponse?e.status:0;
      this.selected=null;this.report.set(null);
      this.error.set(this.t(this.saved()?'refreshFailed':code===409?'locked':code===403?'denied':code===400?'invalid':'failed'));
    }finally{this.busy.set(false);}
  }
}
