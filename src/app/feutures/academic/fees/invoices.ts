import {DatePipe} from '@angular/common';
import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
interface Bill{
 currency:string;total:string;discount:string;
 items:{studentName:string;studentCode:string;course:string;classCode:string;first:string;last:string;cycle:string;units:number;divisor:number;price:string;gross:string}[];
}
interface Receipt{id:string;receipt:string;amount:string;recorded:string;reversed:string|null;method:string;reference?:string;cashier?:string;reviewer?:string;reason?:string}
interface Balance{student?:string;revision?:number;name:string;code:string;paid:string;remaining:string;history:Receipt[]}
interface Invoice extends Bill{
 paid:string;remaining:string;status:string;overdue:boolean;balances:Balance[];
 id:string;number:string;family:boolean;issued:string;due:string;month:string;cancelled:boolean;voided:string|null;
 reason?:string;author?:string;reviewer?:string;automatic?:boolean;
}
interface Page{previous:string;more:boolean;data:Invoice[];config?:{version:number;dueDays:number;start:string|null;zone:string}}
interface Preview{month:string;token:string;data:Bill[]}
const labels:Record<string,string[]>={
 paid:['Paid','ورکړل شوې پیسې','پرداخت شده'],remaining:['Balance due','پاتې پور','باقیمانده'],
 late:['Overdue','مهلت تېر شوی','سررسید گذشته'],partial:['Partially paid','یوه برخه ورکړل شوې','پرداخت قسمی'],
 settled:['Settled','تصفیه شوی','تصفیه شده'],unpaid:['Unpaid','نه دی ورکړل شوی','پرداخت نشده'],
 record:['Record payment','پیسې ثبت کړئ','ثبت پرداخت'],amount:['Amount','مبلغ','مبلغ'],
 method:['Method','د ورکړې ډول','روش پرداخت'],CASH:['Cash','نغدې','نقدی'],BANK:['Bank transfer','بانکي لېږد','انتقال بانکی'],
 ref:['Unique reference','ځانګړې حواله','شماره مرجع یکتا'],close:['Close','تړل','بستن'],
 hint:['Use a unique cash voucher or bank reference. Use Latin letters, digits, dot, slash or dash.','د نغدي سند یا بانک ځانګړې شمېره ولیکئ. لاتیني توري، شمېرې، ټکی، سلېش او کرښه منل کېږي.','شماره یکتای سند نقدی یا حواله بانکی را با حروف لاتین، ارقام، نقطه، خط یا ممیز وارد کنید.'],
 receipts:['Payment history','د ورکړو مخینه','تاریخچه پرداخت'],receipt:['Receipt','رسید','رسید'],
 received:['Received','ترلاسه شوې','دریافت شد'],reversed:['Reversed','بېرته اړول شوی','برگشت داده شد'],
 undo:['Reverse payment','ثبت بېرته واړوئ','برگشت ثبت پرداخت'],
 sure:['Reverse this entry? This does not transfer money.','دا ثبت بېرته واړوئ؟ پیسې په خپله نه لېږدول کېږي.','ثبت برگشت داده شود؟ پول انتقال نمی‌یابد.'],
 check:['Check the amount, reference and currency precision.','مبلغ، حواله او اعشاري شمېرې وګورئ.','مبلغ، مرجع و ارقام اعشاری را بررسی کنید.'],
 title:['Tuition invoices','د فیس بلونه','صورت‌حساب شهریه'],
 load:['Refresh','تازه کول','تازه‌سازی'],wait:['Processing…','لږ صبر وکړئ…','در حال اجرا…'],
 error:['Request failed. Refresh before retrying.','غوښتنه ناکامه شوه. پاڼه تازه کړئ.','درخواست ناکام شد. صفحه را تازه کنید.'],
 conflict:['Already processed or changed. Reload and review.','ثبت شوی یا بدل شوی دی. بیا یې وګورئ.','ثبت شده یا تغییر کرده است. دوباره بررسی کنید.'],
 auto:['Issue automatically after month end','د میاشتې په پای کې اتومات صدور','صدور خودکار پس از پایان ماه'],
 settings:['Billing settings','د بل تنظیمات','تنظیمات صدور'],
 days:['Days until due','د ورکړې مهلت په ورځو','مهلت پرداخت به روز'],
 reason:['Reason','دلیل','دلیل'],save:['Save','خوندي کول','ذخیره'],saved:['Saved','خوندي شو','ذخیره شد'],
 month:['Closed month','تېره میاشت','ماه پایان‌یافته'],preview:['Preview','مخکتنه','پیش‌نمایش'],
 issue:['Issue all','ټول بلونه صادر کړئ','صدور همه'],confirm:['Close this month permanently and post these invoices?','میاشت د تل لپاره وتړل شي او بلونه ثبت شي؟','ماه برای همیشه بسته و صورتحساب‌ها ثبت شوند؟'],
 empty:['No invoices for this selection','د دې ټاکنې لپاره بل نشته','برای این انتخاب صورتحساب موجود نیست'],
 personal:['Your share only','یوازې ستاسو برخه','فقط سهم شما'],family:['Family','کورنۍ','خانواده'],single:['Individual','انفرادي','انفرادی'],
 due:['Due','وروستۍ نېټه','سررسید'],issued:['Issued','صادر شوی','صادر شده'],void:['Cancelled','لغوه شوی','لغو شده'],
 discount:['Discount','تخفیف','تخفیف'],total:['Invoice total','د بل ټول مبلغ','مجموع صورتحساب'],
 print:['Print / Save PDF','چاپ یا PDF','چاپ یا PDF'],cancel:['Cancel invoice','بل لغوه کړئ','لغو صورتحساب'],
 reverse:['Reverse the complete invoice? This cannot be undone.','ټول بل لغوه شي؟ دا کار بېرته نه راګرځي.','تمام صورتحساب لغو شود؟ این کار برگشت ندارد.'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','راتلونکی','بعدی'],history:['Invoice history','د بلونو مخینه','تاریخچه صورتحساب'],
 monthly:['Days','ورځې','روز'],lesson:['Lessons','درسونه','درس‌ها'],course:['Course','کورس','دوره'],
 all:['All months','ټولې میاشتې','همه ماه‌ها'],popup:['Allow print popups','د چاپ کړکۍ ته اجازه ورکړئ','پنجره چاپ را مجاز کنید'],
 manual:['Manual','لاسي','دستی'],scheduled:['Automatic','اتومات','خودکار']
};
@Component({standalone:true,imports:[FormsModule,DatePipe],templateUrl:'./invoices.html',styleUrl:'./invoices.scss'})
export class Invoices{
 private readonly http=inject(HttpClient);
 private readonly destroy=inject(DestroyRef);
 private readonly root=environment.apiUrl.replace(/\/+$/,'')+'/finance/invoices';
 readonly role=inject(AcademyAuthService).role();
 readonly admin=this.role==='admin';
 readonly office=this.admin||this.role==='finance';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 t(key:string){return labels[key]?.[this.lang]??key;}
 language(i:number){this.lang=i;localStorage.setItem('academy-office-lang',String(i));}
 page=signal<Page|null>(null); draft=signal<Preview|null>(null);busy=signal(false);note=signal('');
 month='';filter='';index=1;days=14;auto=false;why='';voidId='';explanation='';
 target='';amount='';method='CASH';reference='';reverseId='';reasonText='';private requestKey='';
 positive(v:string){return /^\d+(?:\.\d+)?$/.test(v)&&/[1-9]/.test(v);}
 validRef(){return /^[a-z0-9][a-z0-9./-]{2,79}$/i.test(this.reference.trim());}
 begin(b:Invoice,a:Balance){
   this.target=b.id+a.student;this.amount=a.remaining;this.method='CASH';this.reference='';
   this.reverseId='';this.voidId='';this.requestKey=crypto.randomUUID();
 }
 record(b:Invoice,a:Balance){
   if(!a.student||!this.positive(this.amount)||!this.validRef())return;
   if(!confirm([this.t('record'),b.number,a.name,a.code,this.amount+' '+b.currency,this.t(this.method),this.reference].join('\n')))return;
   void this.post('/'+b.id+'/payments',{student:a.student,revision:a.revision,request:this.requestKey,amount:this.amount,method:this.method,reference:this.reference});
 }
 undo(r:Receipt){
   if(confirm(this.t('sure')+'\n'+r.receipt+' · '+r.amount))void this.post('/payments/'+r.id+'/reverse',{reason:this.reasonText});
 }
 constructor(){void this.load();}
 private async run(task:()=>Promise<void>){
   if(this.busy())return;
   this.busy.set(true);this.note.set('');
   try{await task();}catch(e){this.draft.set(null);this.note.set(e instanceof HttpErrorResponse&&e.status===409?'conflict':e instanceof HttpErrorResponse&&e.status===400&&this.target?'check':'error');}
   finally{this.busy.set(false);}
 }
 private request<T>(path:string,body?:object){
   return firstValueFrom((body?this.http.post<T>(this.root+path,body):this.http.get<T>(this.root+path))
    .pipe(timeout(60000),takeUntilDestroyed(this.destroy)));
 }
 private async fetchPage(n:number){
   this.target='';this.reverseId='';this.draft.set(null);this.voidId='';this.explanation='';this.page.set(null);
   const p=await this.request<Page>((this.office?'/office':'/me')+'?page='+n+(this.filter?'&month='+encodeURIComponent(this.filter):''));
   this.index=n;this.page.set(p);this.month=this.month||p.previous;
   if(p.config){this.days=p.config.dueDays;this.auto=!!p.config.start;this.why='';}
 }
 load(n=1){return this.run(()=>this.fetchPage(n));}
 preview(){return this.run(async()=>{this.draft.set(await this.request<Preview>('/preview?month='+encodeURIComponent(this.month)));});}
 save(){return this.post('/settings',{dueDays:this.days,auto:this.auto,version:this.page()?.config?.version,reason:this.why});}
 issue(p:Preview){if(p.month===this.month&&confirm(this.t('confirm')))void this.post('/issue',{month:p.month,token:p.token},p.month);}
 cancel(id:string){if(confirm(this.t('reverse')))void this.post('/'+id+'/cancel',{reason:this.explanation});}
 private post(path:string,body:object,month?:string){
   return this.run(async()=>{await this.request(path,body);if(month)this.filter=month;await this.fetchPage(month?1:this.index);this.note.set('saved');});
 }
 print(el:HTMLElement,title:string){
   const w=window.open('','_blank');
   if(!w){this.note.set('popup');return;}
   w.opener=null;w.document.title=title;w.document.documentElement.dir=this.lang?'rtl':'ltr';
   const style=w.document.createElement('style');
   style.textContent='body{font:15px/1.7 Arial;margin:8%;color:#142436}header,footer,.entry{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid #ccc;break-inside:avoid}small{display:block}footer{font-size:18px}';
   w.document.head.append(style);w.document.body.replaceChildren(el.cloneNode(true));w.focus();w.print();
 }
}
