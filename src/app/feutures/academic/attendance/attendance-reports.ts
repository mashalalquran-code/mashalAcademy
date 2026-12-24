import {Component,ElementRef,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {workbook} from './report-workbook';

interface Metrics {
 total:number;attended:number;absent:number;pending:number;excused:number;late:number;early:number;
 rate:number|null;delayed:number;missed:number;
}
interface Row extends Metrics {label:string|null;bucket:string|null;entity:string|null}
interface Report {total:Row;trend:Row[];groups:Row[]}
const labels:Record<string,string[]>={
 popup:['Allow the print window for this site.','د چاپ کړکۍ ته اجازه ورکړئ.','به پنجره چاپ اجازه بدهید.'],
 title:['Attendance reports','د حاضرۍ راپورونه','گزارش‌های حاضری'],
 students:['Students','زده‌کوونکي','شاگردان'],teachers:['Teachers','استادان','استادان'],classes:['Classes','ټولګي','صنف‌ها'],
 day:['Daily','ورځنی','روزانه'],week:['Weekly','اونیز','هفتگی'],month:['Monthly','میاشتنی','ماهانه'],
 from:['From','له','از'],to:['To','تر','تا'],zone:['Time zone','وخت سیمه','منطقه زمانی'],
 q:['Name, code or course','نوم، کوډ یا کورس','نام، کد یا کورس'],apply:['Run report','راپور جوړ کړئ','تهیه گزارش'],
 rate:['Attendance %','د حاضرۍ سلنه','فیصدی حاضری'],total:['Records','ریکارډونه','رکوردها'],
 attended:['Attended','حاضر','حاضر'],absent:['Absent','غیرحاضر','غایب'],late:['Marked late','ثبت شوی ځنډ','تأخیر ثبت شده'],
 early:['Left early','وختي وتلی','خروج زودهنگام'],excused:['Excused','موجه غیابت','غیابت موجه'],
 pending:['Pending','ناتایید شوي','در انتظار'],missed:['Missed lessons','پاتې درسونه','درس‌های برگزار نشده'],
 delayed:['Late starts','ناوخته پیل','شروع ناوقت'],trend:['Attendance by period','د وخت له مخې حاضري','حاضری به تفکیک زمان'],
 compare:['Comparison','پرتله','مقایسه'],start:['Period starts','د مودې پیل','آغاز دوره'],
 note:['Late and early departures count as attended. Excused and pending marks are excluded. Weeks start Monday.',
 'ناوخته راتګ او وختي وتل په حاضرۍ کې شمېرل کېږي. موجه او ناتایید شوي حالتونه په سلنه کې نه شمېرل کېږي. اونۍ د دوشنبې په ورځ پیلېږي.',
 'تأخیر و خروج زودهنگام حاضر حساب می‌شوند. غیابت موجه و موارد در انتظار در فیصدی شامل نیستند. هفته از دوشنبه شروع می‌شود.'],
 classNote:['Each record represents one student in one lesson with a lesson log.','هر ریکارډ د یوه زده‌کوونکي د یوه ثبت شوي درس دی.','هر رکورد یک شاگرد در یک درس ثبت شده است.'],
 teacherNote:['Each record is a completed, missed or reviewable lesson. Late starts come from time logs.',
 'هر ریکارډ یو پای ته رسېدلی، پاتې یا د کتنې وړ درس دی. ناوخته پیل له ثبت شوي وخت څخه اخیستل کېږي.',
 'هر رکورد یک درس پایان یافته، برگزار نشده یا نیازمند بررسی است. شروع ناوقت از ثبت زمان گرفته می‌شود.'],
 print:['Print / Save PDF','چاپ یا PDF','چاپ یا PDF'],busy:['Preparing report…','راپور جوړېږي…','تهیه گزارش…'],
 failed:['Report unavailable. Retry or reduce the range.','راپور ترلاسه نه شو. موده کمه یا بیا هڅه وکړئ.','گزارش دریافت نشد. دوره را کوتاه کنید یا دوباره تلاش کنید.'],
 invalid:['Check the time zone and dates. Use up to 366 days and 5,000 results.','وخت او نېټې وګورئ. تر ۳۶۶ ورځو او ۵۰۰۰ پایلو پورې.','زمان و تاریخ را بررسی کنید. حداکثر ۳۶۶ روز و ۵۰۰۰ نتیجه.'],
 empty:['No records in this range','په دې موده کې ریکارډ نشته','در این دوره رکوردی نیست'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی'],details:['Period totals','د مودو شمېرې','مجموع دوره‌ها']
};
@Component({
 selector:'app-attendance-reports',standalone:true,imports:[FormsModule],
 templateUrl:'./attendance-reports.html',styleUrl:'./attendance-reports.scss'
})
export class AttendanceReports {
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private root=environment.apiUrl.replace(/\/+$/,'')+'/academic/attendance-reports';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Kabul';
 zones=Array.from(new Set([this.zone,'Asia/Kabul','UTC',...((Intl as unknown as {supportedValuesOf?:(key:string)=>string[]}).supportedValuesOf?.('timeZone')??[])]));
 to=new Intl.DateTimeFormat('sv-SE',{timeZone:this.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 from=this.to.slice(0,8)+'01';
 view='students';period='day';q='';page=1;size=20;
 columns:(keyof Metrics)[]=['total','attended','absent','late','early','pending','excused','rate'];
 cards:(keyof Metrics)[]=['rate','attended','absent','pending'];
 get fields():(keyof Metrics)[]{return this.view==='teachers'?[...this.columns,'delayed','missed']:this.columns;}
 report=signal<Report|null>(null);error=signal('');busy=signal(false);
 printing=signal(false);
 constructor(){void this.load();}
 t(k:string){return labels[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 clear(){this.report.set(null);this.error.set('');this.page=1;}
 display(r:Row,k:keyof Metrics){return r[k]===null?'—':String(r[k])+(k==='rate'?'%':'');}
 async load(){
   if(this.busy())return;
   this.clear();
   if(!this.from||!this.to||this.to<this.from||Date.parse(this.to)-Date.parse(this.from)>365*86400000){
     this.error.set('invalid');return;
   }
   this.busy.set(true);
   const params={from:this.from,to:this.to,period:this.period,view:this.view,zone:this.zone,q:this.q.trim()};
   try{
     this.report.set(await firstValueFrom(this.http.get<Report>(this.root,{params}).pipe(timeout(25000),takeUntilDestroyed(this.destroy))));
   }catch(e){this.error.set(e instanceof HttpErrorResponse&&e.status===400?'invalid':'failed');}
   finally{this.busy.set(false);}
 }
 download(r:Report){
   const keys=this.fields;
   const header=keys.map(k=>this.t(k));
   const values=(v:Row)=>keys.map(k=>v[k]);
   workbook([[this.t('title'),this.t(this.view),this.t(this.period)],[this.from,this.to,this.zone,this.q],
     [this.t('total'),...header],[this.t('total'),...values(r.total)],[],
     [this.t('start'),...header],...r.trend.map(v=>[v.bucket,...values(v)]),[],
     [this.t(this.view),...header],...r.groups.map(v=>[v.label,...values(v)])],
     'attendance-'+this.view+'-'+this.from+'-'+this.to+'.xlsx',this.lang!==0);
 }
 private host=inject<ElementRef<HTMLElement>>(ElementRef);
 print(){
   const win=window.open('','_blank');
   if(!win){this.error.set('popup');return;}
   win.opener=null;
   this.printing.set(true);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     try{
       if(win.closed)return;
       const doc=win.document;
       doc.title='Mashal Academy · '+this.t('title')+' · '+this.from+' - '+this.to;
       const paper=this.host.nativeElement.querySelector('main')!.cloneNode(true) as HTMLElement;
       paper.querySelectorAll('form,button,select,footer,.bars,.meter,[role]').forEach(n=>n.remove());
       const style=doc.createElement('style');
       style.textContent=`
         @page{size:A4 landscape;margin:12mm}
         body{font:10pt/1.5 Arial,sans-serif;color:#132a42}
         h1,h2{margin:6px 0} h2{font-size:13pt}
         .cards{display:flex;gap:15px;margin:12px 0}
         strong{margin-inline-start:8px}
         table{border-collapse:collapse;width:100%;font-size:9pt;table-layout:fixed}
         th,td{text-align:start;overflow-wrap:anywhere;padding:5px;border:1px solid #b9cad6}
         th:first-child{width:18%}
         tr{break-inside:avoid} header{break-after:avoid}
         thead,.total{font-weight:bold;background:#e9f3fa}
         .chart h2,header>small{display:none}
       `;
       doc.head.append(style);
       doc.body.replaceChildren(paper);
       win.focus();win.print();
     }finally{this.printing.set(false);}
   }));
 }
}
