import {ActivatedRoute} from '@angular/router';
import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {PermissionService} from '../../../shared/authorization/services/permission.service';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
interface Person{id:string;name:string;studentCode:string}
interface Page{data:Person[];page:number;more:boolean}
interface Enrollment{id:string;courseId:string;classCode:string;nameEn:string;namePs:string|null;nameFa:string|null}
interface Rate{awardPoints:number|null;awardEnd:string|null;quote:string|null;childPosition:number|null;siblingPoints:number|null;id:string;title:string;code:string;version:number;courseId:string|null;audience:string;trialDays:number;currency:string;cycle:string;base:string;net:string}
interface Entry extends Enrollment{state:string;currency:string;cycle:string;base:string;net:string;startsOn:string;endsOn:string;username?:string;reason?:string;title?:string;version?:number}
interface Profile{person:Person;zone:string;today:string;start:string;history:Entry[];enrollments:Enrollment[];policies:Rate[]}
const words:Record<string,string[]>={
 award:['Scholarship · valid through','بورس · وروستۍ ورځ','بورسیه · معتبر تا'],
 rank:['Child position','د ماشوم ترتیب','ترتیب فرزند'],
 missing:['Check family link, enrollment and family policies.','د کورنۍ تړاو، نوم‌لیکنه او د کورنۍ نرخونه وګورئ.','پیوند خانواده، شمولیت و نرخ خانواده را بررسی کنید.'],
 cycle:['Billing cycle','د فیس دوره','دوره فیس'],monthly:['Monthly','میاشتنی','ماهانه'],
 lesson:['Per lesson','هر درس','هر درس'],course:['Per course','هر کورس','هر کورس'],
 audience:['Category','ډله','گروه'],individual:['Individual','انفرادي','انفرادی'],group:['Group','ګروپي','گروهی'],
 family:['Family','کورنۍ','خانواده'],orphan:['Orphan scholarship','د یتیم بورس','بورسیه یتیم'],
 trial:['Free trial','وړیا ازموینه','دوره آزمایشی رایگان'],trialDays:['Trial days','د ازموینې ورځې','روزهای آزمایشی'],
 courseName:['Course','کورس','کورس'],any:['All courses','ټول کورسونه','تمام کورس‌ها'],
 currency:['Currency','اسعار','واحد پول'],base:['Base fee','اصلي فیس','فیس اصلی'],
 discount:['Discount','تخفیف','تخفیف'],none:['None','نشته','بدون تخفیف'],percent:['Percentage %','سلنه %','فیصدی %'],
 fixed:['Fixed amount','ټاکلی مبلغ','مبلغ ثابت'],waiver:['Full waiver','بشپړه معافي','معافیت کامل'],
 net:['Net fee','وروستی فیس','فیس نهایی'],reason:['Change reason','د بدلون دلیل','دلیل تغییر'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی'],
 busy:['Please wait…','لږ صبر وکړئ…','لطفاً صبر کنید…'],
 failed:['Refresh before retrying.','له بیا هڅې مخکې پاڼه تازه کړئ.','پیش از تلاش دوباره صفحه را تازه کنید.'],
 heading:['Student fees','د زده‌کوونکو فیسونه','فیس شاگردان'],mine:['My fees','زما فیسونه','فیس من'],
 find:['Student name or code','د زده‌کوونکي نوم یا کوډ','نام یا کد شاگرد'],search:['Search','لټون','جستجو'],
 back:['Student list','د زده‌کوونکو لېست','فهرست شاگردان'],empty:['No results','پایله نشته','نتیجه نیست'],
 start:['Start date','د پیل نېټه','تاریخ شروع'],end:['Last day','وروستۍ ورځ','آخرین روز'],
 active:['Active enrollment','فعاله نوم‌لیکنه','شمولیت فعال'],noneActive:['No eligible open class','وړ پرانیستی ټولګی نشته','صنف باز واجد شرایط نیست'],
 exact:['Course match','د همدې کورس نرخ','نرخ همین کورس'],general:['General rate','عمومي نرخ','نرخ عمومی'],
 choose:['Choose a rate','نرخ وټاکئ','نرخ را انتخاب کنید'],assign:['Assign fee','فیس وټاکئ','تعیین فیس'],
 history:['Fee history','د فیس مخینه','تاریخچه فیس'],current:['Current','روان','جاری'],expired:['Expired','پای ته رسېدلی','منقضی'],
 future:['Scheduled','راتلونکی','آینده'],ended:['Enrollment ended','نوم‌لیکنه ختمه شوې','شمولیت پایان یافته'],
 note:['Rates per billing cycle. These are not outstanding balances.','دا د هرې دورې نرخونه دي. د پور اندازه جلا حسابېږي.','این نرخ هر دوره است. بدهی جدا محاسبه می‌شود.'],
 confirm:['Confirm this fee and period?','دا فیس او موده تاییدوئ؟','این فیس و دوره تأیید شود؟'],
 saved:['Fee assigned','فیس ثبت شو','فیس ثبت شد'],refresh:['Refresh','تازه کول','تازه‌سازی'],
 conflict:['Overlapping dates or changed enrollment or price. Check history and refresh.',
 'نېټې سره ګډې دي یا نوم‌لیکنه او نرخ بدل شوی. مخینه وګورئ او پاڼه تازه کړئ.',
 'تاریخ‌ها تداخل دارند یا شمولیت و نرخ تغییر کرده است. تاریخچه را بررسی و تازه کنید.'],
 invalid:['Check dates and required fields.','نېټې او اړین معلومات وګورئ.','تاریخ‌ها و معلومات ضروری را بررسی کنید.']
};
@Component({selector:'app-student-fees',standalone:true,imports:[FormsModule],templateUrl:'./student-fees.html',styleUrl:'./student-fees.scss'})
export class StudentFees {
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private role=inject(AcademyAuthService).role();
 private permissions=inject(PermissionService);
 mine=this.role==='student';
 get manage(){return this.role==='admin'&&this.permissions.hasPermission('finance.assignments.manage');}
 private url=environment.apiUrl.replace(/\/+$/,'')+'/finance/fee-assignments';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 list=signal<Page|null>(null);profile=signal<Profile|null>(null);busy=signal(false);error=signal('');saved=signal(false);
 query='';student='';enrollment='';audience='individual';start='';end='';policy='';reason='';
 constructor(){
   const params=inject(ActivatedRoute).snapshot.queryParamMap;
   const sid=params.get('student'),eid=params.get('enrollment'),date=params.get('start');
   if(this.manage&&sid&&eid&&date&&/^[a-f0-9-]{36}$/i.test(sid)&&/^[a-f0-9-]{36}$/i.test(eid)){
     void this.load(sid,1,date).then(()=>{
       this.enrollment=this.profile()?.enrollments.some(e=>e.id===eid)?eid:'';
     });
   }else void this.load();
 }
 t(k:string){return words[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 title(c:Enrollment){return (this.lang===1?c.namePs:this.lang===2?c.nameFa:c.nameEn)||c.nameEn;}
 get group(){return this.profile()?.enrollments.find(e=>e.id===this.enrollment);}
 get rates(){const g=this.group;return g?this.profile()?.policies.filter(v=>v.audience===this.audience&&(!v.courseId||v.courseId===g.courseId))??[]:[];}
 get selected(){return this.rates.find(v=>v.id===this.policy);}
 get last(){
   const days=this.selected?.trialDays;
   if(!days)return this.end;
   const d=new Date(this.start);d.setUTCDate(d.getUTCDate()+days-1);
   return Number.isFinite(d.getTime())&&d.getUTCFullYear()<=9999?d.toISOString().slice(0,10):'';
 }
 reset(){this.policy='';this.reason='';this.end='';this.saved.set(false);this.error.set('');}
 async load(student='',page=1,date='',save=false){
   if(this.busy())return;
   const row=this.selected,group=this.group,p=this.profile();
   const payload={quote:row?.quote??null,studentId:student,enrollmentId:this.enrollment,policyId:this.policy,startsOn:this.start,endsOn:row?.trialDays?null:this.end,reason:this.reason.trim()};
   if(save&&(!row||!p||!group||!this.last||this.last<this.start||this.start!==p.start||!payload.reason||
     !window.confirm([p.person.name+' · '+p.person.studentCode,this.title(group)+' · '+group.classCode,row.title+' · '+row.net+' '+row.currency+' · '+this.t(row.cycle),this.start+' — '+this.last,this.t('confirm')].join('\n'))))return;
   this.busy.set(true);this.error.set('');this.saved.set(false);
   try{
     if(save){
       await firstValueFrom(this.http.post(this.url,payload).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
       this.saved.set(true);
     }
     if(!this.mine&&!student){
       this.student='';this.profile.set(null);this.list.set(null);
       const result=await firstValueFrom(this.http.get<Page>(this.url,{params:{q:this.query.trim(),page}})
          .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
       this.list.set(result);return;
     }
     const params:Record<string,string>={};
     if(date&&!this.mine)params['date']=date;
     const data=await firstValueFrom(this.http.get<Profile>(this.url+(this.mine?'/me':'/profile/'+student),{params})
       .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
     if(student!==this.student){this.audience='individual';this.enrollment='';}
     this.student=student;this.start=data.start;this.profile.set(data);
     if(!this.group)this.enrollment=data.enrollments[0]?.id??'';
     this.policy='';this.reason='';this.end='';
   }catch(e){
     const status=e instanceof HttpErrorResponse?e.status:0;
     if(p)this.start=p.start;
     if(save){this.policy='';this.reason='';}
     this.error.set(status===409?'conflict':status===400?'invalid':'failed');
   }finally{this.busy.set(false);}
 }
}
