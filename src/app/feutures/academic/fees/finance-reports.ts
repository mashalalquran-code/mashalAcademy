import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient} from '@angular/common/http';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {finalize,timeout} from 'rxjs';
import {environment} from '../../../../environments/environment';
import {workbook,type ReportSheet} from './report-workbook';

const flows=['tuition','billed','voided','receipts','reversed','cash','bank','net'] as const;
const metrics=['net','tuition','closing','overdue','cash','bank','reversed','students','opening','billed','voided','receipts','discount'] as const;
type Flow=Record<typeof flows[number],string>&{date:string};
interface Report{
 from:string;to:string;currency:string;currencies:string[];zone:string;today:string;
 totals:Record<typeof metrics[number],string|number>;daily:Flow[];monthly:Flow[];
 debts:{name:string;code:string;invoice:string;due:string;days:number;balance:string}[];
 awards:{name:string;code:string;invoice:string;issued:string;discount:string;net:string}[];
}
const labels:Record<string,string[]>={
 title:['Financial reports','مالي راپورونه','گزارش‌های مالی'],from:['From','له نېټې','از تاریخ'],to:['Through','تر نېټې','تا تاریخ'],
 currency:['Currency','اسعار','ارز'],run:['Show report','راپور وښیه','نمایش گزارش'],today:['Today','نن','امروز'],
 month:['This month','روانه میاشت','ماه جاری'],summary:['Summary','لنډیز','خلاصه'],metric:['Measure','شاخص','شاخص'],value:['Value','ارزښت','مقدار'],
 daily:['Daily','ورځنی','روزانه'],monthly:['Monthly','میاشتنی','ماهانه'],debts:['Outstanding','پاتې پورونه','بدهی‌ها'],
 late:['Overdue students','د پور له مهلته تېر زده‌کوونکي','شاگردان با بدهی معوق'],awards:['Scholarships','بورسونه','بورسیه‌ها'],
 date:['Period','موده','دوره'],tuition:['Net billed','خالص صادر شوي فیسونه','شهریه خالص صادرشده'],billed:['Issued','صادر شوي بلونه','مبلغ صادرشده'],
 voided:['Cancelled','لغوه شوي بلونه','لغو شده'],receipts:['Gross receipts','ټولې ترلاسه شوې پیسې','کل دریافتی'],
 reversed:['Reversed payments','بېرته اړول شوي ثبتونه','برگشت پرداخت‌ها'],
 net:['Net collections','خالصې ترلاسه شوې پیسې','دریافتی خالص'],cash:['Net cash','خالصې نغدې','نقد خالص'],bank:['Net bank transfers','خالص بانکي لېږدونه','حواله بانکی خالص'],
 opening:['Opening debt','لومړنی پور','بدهی آغاز دوره'],closing:['Closing debt','وروستی پاتې پور','بدهی پایان دوره'],
 overdue:['Past due','له مهلته تېر پور','بدهی معوق'],students:['Students overdue','پوروړي له تېر مهلت سره','تعداد شاگردان با بدهی معوق'],
 discount:['Discount on award lines','د بورس لرونکو فیسونو تخفیف','تخفیف ردیف‌های بورسیه'],
 name:['Student','زده‌کوونکی','شاگرد'],code:['Code','کوډ','کد'],invoice:['Invoice','بل','صورتحساب'],
 due:['Due date','د ورکړې وروستۍ نېټه','سررسید'],days:['Days late','د ځنډ ورځې','روزهای تأخیر'],balance:['Balance','پاتې پور','باقیمانده'],
 issued:['Issue date','د صدور نېټه','تاریخ صدور'],fee:['Net fee','خالص فیس','شهریه خالص'],
 empty:['No matching records','ریکارډ نشته','موردی یافت نشد'],loading:['Loading…','لږ صبر وکړئ…','در حال دریافت…'],
 pdf:['Print / PDF','چاپ یا PDF','چاپ یا PDF'],error:['Could not load. Check dates and access.','راپور ترلاسه نه شو. نېټې او اجازه وګورئ.','تاریخ و دسترسی را بررسی کنید.'],
 range:['Select 1–366 days ending today or earlier.','له ۱ تر ۳۶۶ ورځو پورې موده وټاکئ. وروستۍ نېټه باید له نن وروسته نه وي.','از ۱ تا ۳۶۶ روز تا امروز یا پیش از آن را انتخاب کنید.'],
 note:['Debt includes earlier bills. Award discounts include any policy discount on those lines.','پخواني پورونه هم شامل دي. د بورس د کرښو په تخفیف کې د فیس د تګلارې تخفیف هم شامل دی.','بدهی‌های قبلی و تخفیف پالیسی در ردیف‌های بورسیه نیز شامل است.'],
 zone:['Time zone','وخت سیمه','منطقه زمانی'],popup:['Allow the print window.','د چاپ کړکۍ ته اجازه ورکړئ.','پنجره چاپ را مجاز کنید.']
};
@Component({standalone:true,imports:[FormsModule],templateUrl:'./finance-reports.html',styleUrl:'./finance-reports.scss'})
export class FinanceReports{
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private root=environment.apiUrl.replace(/\/+$/,'')+'/finance/reports';
 readonly metrics=metrics;
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 report=signal<Report|null>(null);busy=signal(false);error=signal('');
 from='';to='';currency='';today='';currencies:string[]=[];active=0;
 tables:ReportSheet[]=[];
 constructor(){this.load(true);}
 t(k:string){return labels[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));const r=this.report();if(r)this.build(r);}
 quick(month:boolean){this.from=month?this.today.slice(0,7)+'-01':this.today;this.to=this.today;this.load();}
 load(initial=false){
   if(this.busy())return;
   const params:Record<string,string>={};
   if(!initial&&this.today){
     if(!this.from||!this.to||this.to>this.today||this.from>this.to||Date.parse(this.to)-Date.parse(this.from)>365*86400000){
       this.error.set('range');return;
     }
     Object.assign(params,{from:this.from,to:this.to,currency:this.currency});
   }
   this.error.set('');this.busy.set(true);this.report.set(null);
   this.http.get<Report>(this.root,{params}).pipe(timeout(45000),takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false)))
    .subscribe({next:r=>{
      this.from=r.from;this.to=r.to;this.currency=r.currency;this.today=r.today;this.currencies=r.currencies;
      this.build(r);this.report.set(r);
    },error:()=>this.error.set('error')});
 }
 private build(r:Report){
   const sheet=(key:string,fields:string[],rows:string[][],numeric:number[]):ReportSheet=>({title:this.t(key),headers:fields.map(k=>this.t(k)),rows,numeric});
   const series=(key:string,data:Flow[])=>sheet(key,['date',...flows],data.map(v=>[v.date,...flows.map(f=>v[f])]),flows.map((_,i)=>i+1));
   const debts=(late:boolean)=>sheet(late?'late':'debts',['code','name','invoice','due','days','balance'],
    r.debts.filter(b=>!late||b.days>0).map(b=>[b.code,b.name,b.invoice,b.due,String(b.days),b.balance]),[4,5]);
   this.tables=[series('daily',r.daily),series('monthly',r.monthly),debts(false),debts(true),
    sheet('awards',['code','name','invoice','issued','discount','fee'],r.awards.map(a=>[a.code,a.name,a.invoice,a.issued,a.discount,a.net]),[4,5])];
 }
 private filename(r:Report){return 'Mashal-'+r.currency+'-'+r.from+'-'+r.to;}
 excel(r:Report){
   const summary:ReportSheet={title:this.t('summary'),headers:[this.t('metric'),this.t('value')],numeric:[1],
    rows:[[this.t('from'),r.from],[this.t('to'),r.to],[this.t('currency'),r.currency],[this.t('zone'),r.zone],
      ...metrics.map(k=>[this.t(k),String(r.totals[k])]),[this.t('awards'),this.t('note')]]};
   const url=URL.createObjectURL(workbook([summary,...this.tables],!!this.lang));
   const link=document.createElement('a');link.download=this.filename(r)+'.xlsx';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 print(r:Report,element:HTMLElement){
   const w=window.open('','_blank');if(!w){this.error.set('popup');return;}
   w.opener=null;w.document.title=this.filename(r);w.document.documentElement.dir=this.lang?'rtl':'ltr';
   const copy=element.cloneNode(true) as HTMLElement;
   copy.querySelectorAll('nav,button').forEach(x=>x.remove());copy.querySelectorAll('[hidden]').forEach(x=>x.removeAttribute('hidden'));
   const style=w.document.createElement('style');
   style.textContent='@page{size:A4 landscape;margin:12mm}body{font:12px Arial;color:#142838}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px;text-align:start}tr,.card{break-inside:avoid}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}strong{display:block;font-size:16px}.sheet{break-before:page}thead{display:table-header-group}';
   w.document.head.append(style);w.document.body.replaceChildren(copy);w.focus();w.print();
 }
}
