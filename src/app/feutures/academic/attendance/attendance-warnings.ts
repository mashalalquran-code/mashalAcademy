import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
import {interval} from 'rxjs';
import {RouterLink} from '@angular/router';

interface Warning {
 id:string; name?:string; username?:string; participantRole:string; kind:string; threshold:number; hits:number;
 lastLesson:string; openedAt:string; closedAt:string|null; warningDays:number; version:number;
}
interface Report {data:Warning[];page:number;more:boolean;checkedAt:string|null;stale:boolean}
const labels:Record<string,string[]>={
 office:['Attendance warnings','د حاضرۍ خبرتیاوې','هشدارهای حاضری'],
 mine:['My warnings','زما خبرتیاوې','هشدارهای من'],
 active:['Active','فعالې','فعال'],closed:['History','مخینه','تاریخچه'],
 absent:['Absences','غیرحاضرۍ','غیابت‌ها'],late:['Late arrivals','ناوخته راتګ','تأخیرها'],
 all:['All types','ټول ډولونه','همه انواع'],teacher:['Teacher','استاد','استاد'],student:['Student','زده‌کوونکی','شاگرد'],
 refresh:['Refresh','تازه کول','تازه‌سازی'],search:['Name or username','نوم یا کارن نوم','نام یا نام کاربری'],
 checked:['Last scan','وروستۍ کتنه','آخرین بررسی'],threshold:['Threshold','ټاکلی حد','حد تعیین شده'],
 days:['days','ورځې','روز'],last:['Latest lesson counted','وروستی شمېرل شوی درس','آخرین درس محاسبه شده'],
 opened:['Opened','پیل','آغاز'],ended:['Closed','پای','پایان'],
 policy:['Policy version','د پالیسۍ نسخه','نسخه پالیسی'],
 settings:['Attendance settings','د حاضرۍ تنظیمات','تنظیمات حاضری'],
 correct:['Request correction','د سمون غوښتنه','درخواست اصلاح'],
 info:['Counts use recorded attendance across all classes. Warnings do not suspend accounts.',
 'د ټولو ټولګیو ثبت شوې حاضري شمېرل کېږي. خبرتیا حساب نه ځنډوي.',
 'حاضری ثبت شده در تمام صنف‌ها محاسبه می‌شود. هشدار حساب را تعلیق نمی‌کند.'],
 snapshot:['History shows the last counts before each warning closed.','مخینه د خبرتیا تر تړلو مخکې وروستۍ شمېرې ښيي.','تاریخچه آخرین تعداد پیش از بسته شدن هشدار را نشان می‌دهد.'],
 stale:['Waiting for a recent scan. Counts may be outdated.','تازه کتنې ته منتظر یو. شمېرې ښايي زړې وي.','منتظر بررسی تازه هستیم. آمار ممکن است قدیمی باشد.'],
 busy:['Loading…','لږ صبر وکړئ…','در حال دریافت…'],empty:['No matching warnings','خبرتیا نشته','هشداری یافت نشد'],
 failed:['Could not load warnings. Try again.','خبرتیاوې ترلاسه نه شوې. بیا هڅه وکړئ.','هشدارها بارگذاری نشد. دوباره تلاش کنید.'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی']
};
@Component({
 selector:'app-attendance-warnings',standalone:true,imports:[DatePipe,FormsModule,RouterLink],
 templateUrl:'./attendance-warnings.html',styleUrl:'./attendance-warnings.scss'
})
export class AttendanceWarnings {
 readonly role=inject(AcademyAuthService).role();
 readonly office=this.role==='admin'||this.role==='hr';
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private url=environment.apiUrl.replace(/\/+$/,'')+'/academic/attendance-warnings/'+(this.office?'office':'me');
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 state='active';kind='all';search='';private applied='';
 report=signal<Report|null>(null);busy=signal(false);failed=signal(false);
 constructor(){
   void this.load();
   interval(60000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{
     if(!document.hidden&&this.applied===this.search.trim())void this.load(this.report()?.page??1);
   });
 }
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 t(k:string){return labels[k]?.[this.lang]??k;}
 async load(page=1,state=this.state,kind=this.kind){
   if(this.busy())return;
   this.busy.set(true);this.failed.set(false);
   const search=this.search.trim();
   if(search!==this.applied)page=1;
   this.state=state;this.kind=kind;this.applied=search;
   const params:Record<string,string>={state,kind,page:String(page),limit:'15'};
   if(this.office&&search)params['search']=search;
   try{
     const get=()=>firstValueFrom(this.http.get<Report>(this.url,{params}).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
     let result=await get();
     if(page>1&&!result.data.length){params['page']='1';result=await get();}
     this.report.set(result);
   }catch{this.report.set(null);this.failed.set(true);}
   finally{this.busy.set(false);}
 }
}
