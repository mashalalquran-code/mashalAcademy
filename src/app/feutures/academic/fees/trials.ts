import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
import {RouterLink} from '@angular/router';
import {interval} from 'rxjs';
interface Course{classCode:string;nameEn:string;namePs:string|null;nameFa:string|null;enrollmentId:string;title:string;trialDays:number}
interface Choice extends Course{policyId:string}
interface Trial extends Course{
 id:string;name:string;studentCode:string;studentId:string;status:string;reason:string;note:string|null;
 start:string|null;finish:string|null;nextDate:string;remaining:number|null;paid:string|null;createdAt:string;
 extensions:{before:string;after:string;reason:string}[]|null;
 total:number;attended:number;absent:number;excused:number;unmarked:number;
}
interface Page{today:string;zone:string;page:number;more:boolean;stats:{status:string;n:number;ending:number}[];choices:Choice[];data:Trial[]}
const labels:Record<string,string[]>={
 title:['Free trials','وړیا ازمایښتي دورې','دوره‌های آزمایشی رایگان'],
 pending:['Pending','منتظر','در انتظار'],active:['Active','فعال','فعال'],expired:['Expired','پای ته رسېدلي','پایان یافته'],
 scheduled:['Scheduled','ټاکل شوي','زمان‌بندی شده'],converted:['Paid plan started','فیس لرونکې دوره پیل شوې','دوره با فیس آغاز شده'],
 ended:['Enrollment ended','نوم‌لیکنه ختمه شوې','شمولیت پایان یافته'],rejected:['Rejected','رد شوي','رد شده'],all:['All','ټولې','همه'],
 apply:['Apply for trial','د وړیا دورې غوښتنه','درخواست دوره آزمایشی'],days:['days','ورځې','روز'],
 choice:['Class and trial policy','ټولګی او د دورې پالیسي','صنف و پالیسی دوره'],
 missing:['No available trial. Check enrollment, policy and prior trials.','وړیا دوره نشته. نوم‌لیکنه، پالیسي او پخوانۍ دورې وګورئ.','دوره موجود نیست. شمولیت، پالیسی و دوره‌های قبلی را بررسی کنید.'],
 reason:['Reason','دلیل','دلیل'],public:['Reason visible to student','دلیل زده‌کوونکي ته ښکاري','دلیل برای شاگرد نمایش داده می‌شود'],
 start:['First day','لومړۍ ورځ','روز اول'],finish:['New last day','د پای نوې نېټه','آخرین روز جدید'],
 approve:['Approve','منل','تأیید'],reject:['Reject','ردول','رد'],extend:['Extend','تمدید','تمدید'],
 paid:['Set paid rate','فیس ټاکل','تعیین فیس'],plan:['Paid plan starts','د فیس پیل','آغاز دوره با فیس'],
 attendance:['Attendance','حاضري','حاضری'],attended:['Attended','حاضر','حاضر'],absent:['Absent','غیرحاضر','غایب'],
 excused:['Excused','موجه','موجه'],unmarked:['Unmarked','ناتایید','ثبت نشده'],
 left:['Days after today','له نن وروسته پاتې ورځې','روزهای باقی‌مانده پس از امروز'],
 ending:['Trials ending today','نن ختمېدونکې دورې','دوره‌هایی که امروز پایان می‌یابند'],
 last:['Trial ends today','نن د دورې وروستۍ ورځ ده','امروز آخرین روز دوره است'],
 history:['History','مخینه','تاریخچه'],empty:['No matching trials','دوره ونه موندل شوه','دوره یافت نشد'],
 search:['Name, code or course','نوم، کوډ یا کورس','نام، کد یا کورس'],
 review:['Review','کتنه','بررسی'],close:['Close','تړل','بستن'],refresh:['Refresh','تازه کول','تازه‌سازی'],
 saved:['Saved','ثبت شو','ثبت شد'],busy:['Processing…','لږ صبر وکړئ…','در حال اجرا…'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی'],
 error:['Check eligibility, dates and overlapping fees. Refresh before retrying.',
 'د نوم‌لیکنې حالت، نېټې او د فیسونو ټکر وګورئ. له بیا هڅې مخکې پاڼه تازه کړئ.',
 'وضعیت شمولیت، تاریخ‌ها و تداخل فیس‌ها را بررسی کنید. پیش از تلاش دوباره تازه کنید.']
};
@Component({selector:'app-trials',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./trials.html',styleUrl:'./trials.scss'})
export class Trials{
 private root=environment.apiUrl.replace(/\/+$/,'')+'/finance/trials';
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 office=inject(AcademyAuthService).role()==='admin';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 page=signal<Page|null>(null);busy=signal(false);message=signal('');
 filters=['all','pending','scheduled','active','expired','converted','ended','rejected'];
 state='all';query='';applied='';choice:Choice|null=null;selected:Trial|null=null;
 start='';finish='';reason='';editing=false;
 constructor(){
   void this.load();
   interval(60000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{
     if(!document.hidden&&!this.editing&&!this.busy()&&this.query===this.applied&&this.message()!=='error')void this.load(this.page()?.page??1);
   });
 }
 t(k:string){return labels[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 title(c:Course){return (this.lang===1?c.namePs:this.lang===2?c.nameFa:c.nameEn)||c.nameEn;}
 ending(p:Page){return p.stats.find(v=>v.status==='active')?.ending??0;}
 count(p:Page,k:string){return k==='all'?p.stats.reduce((s,v)=>s+v.n,0):p.stats.find(v=>v.status===k)?.n??0;}
 open(r:Trial|null){
   this.selected=r;this.choice=null;this.start=this.page()?.today??'';this.finish='';this.reason='';this.editing=true;this.message.set('');
 }
 close(){this.selected=null;this.choice=null;this.editing=false;this.reason='';}
 async load(n=1,state=this.state,action=''){
   if(this.busy())return;
   const r=this.selected,c=this.choice,reason=this.reason.trim();
   let data:unknown;
   if(action){
     if(!reason)return;
     if(c&&action==='apply')data={reason,enrollmentId:c.enrollmentId,policyId:c.policyId};
     else if(r){
       if(!window.confirm([r.name,r.studentCode,r.classCode,r.title,this.t(action),action==='extend'?this.finish:action==='approve'?this.start+' · '+r.trialDays+' '+this.t('days'):''].join('\n')))return;
       data={action,reason,...(action==='approve'?{start:this.start}:action==='extend'?{finish:this.finish,previous:r.finish}:{})};
     }else return;
   }
   this.busy.set(true);this.message.set('');
   try{
     if(action){
       await firstValueFrom(this.http.post(this.root+(this.office?'/office/'+r?.id:'/me'),data)
         .pipe(timeout(25000),takeUntilDestroyed(this.destroy)));
       this.close();this.page.set(null);this.message.set('saved');state='all';n=1;
     }
     const q=this.query;
     const result=await firstValueFrom(this.http.get<Page>(this.root+(this.office?'/office':'/me'),{params:{state,page:n,q}})
       .pipe(timeout(25000),takeUntilDestroyed(this.destroy)));
     this.page.set(result);this.state=state;this.applied=q;
   }catch{this.message.set('error');}finally{this.busy.set(false);}
 }
}
