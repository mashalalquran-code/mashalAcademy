import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
interface Entry{
 id:string;kind:string;status:string;studentCode?:string;name?:string;renewalOf:string|null;
 reason:string;note:string|null;start:string|null;finish:string|null;points:number|null;renewable:boolean;createdAt:string;
}
interface Page{today:string;data:Entry[];page:number;more:boolean}
const labels:Record<string,string[]>={
 heading:['Scholarships','بورسونه','بورسیه‌ها'],apply:['Apply','غوښتنه ثبت کړئ','ثبت درخواست'],
 general:['General','عمومي','عمومی'],orphan:['Orphan','یتیم','یتیم'],kind:['Category','ډول','نوع'],
 reason:['Application reason','د غوښتنې دلیل','دلیل درخواست'],file:['Evidence · one PDF, up to 5 MB','سند · یو PDF تر ۵ مېګابایټو','سند · یک PDF تا ۵ مگابایت'],
 renew:['Renew','تمدید','تمدید'],close:['Close','تړل','بستن'],history:['Applications','غوښتنې','درخواست‌ها'],
 review:['Review','کتنه','بررسی'],download:['Download evidence','سند ښکته کړئ','دریافت سند'],
 verified:['Verified','سند تایید شوی','سند تأیید شده'],submitted:['Submitted','سپارل شوې','ارسال شده'],
 active:['Active','فعال','فعال'],expired:['Expired','پای ته رسېدلی','منقضی'],future:['Scheduled','راتلونکی','آینده'],
 rejected:['Rejected','رد شوې','رد شده'],all:['All','ټولې','همه'],verify:['I checked the document. Verify it','سند مې وکوت، تایید یې کړئ','سند را بررسی کردم، تأیید شود'],
 approve:['Approve','منل','تأیید'],reject:['Reject','ردول','رد'],note:['Decision reason visible to student','د پرېکړې دلیل زده‌کوونکي ته ښکاري','دلیل تصمیم برای شاگرد نمایش داده می‌شود'],
 start:['First day','لومړۍ ورځ','روز اول'],finish:['Last day','وروستۍ ورځ','روز آخر'],percent:['Award %','د بورس سلنه','فیصدی بورسیه'],
 info:['One pending application at a time. Renewal requires fresh evidence.',
 'په یوه وخت کې یوه غوښتنه تر کتنې لاندې وي. د تمدید لپاره نوی سند اړین دی.',
 'در یک زمان یک درخواست در حال بررسی است. تمدید به سند تازه نیاز دارد.'],
 saved:['Saved','ثبت شو','ثبت شد'],busy:['Processing…','لږ صبر وکړئ…','در حال اجرا…'],
 empty:['No applications','غوښتنه نشته','درخواستی نیست'],refresh:['Refresh','تازه کول','تازه‌سازی'],
 next:['Next','بل','بعدی'],previous:['Previous','مخکینی','قبلی'],
 scan:['Scanner unavailable. Try again later.','سکنر کار نه کوي. وروسته بیا هڅه وکړئ.','اسکنر در دسترس نیست. بعداً تلاش کنید.'],
 invalid:['Check the PDF, fields and dates.','PDF، معلومات او نېټې وګورئ.','فایل PDF، معلومات و تاریخ‌ها را بررسی کنید.'],
 conflict:['Check pending applications, approval dates and document review. Refresh.','روانې غوښتنې، نېټې او د سند کتنه وګورئ. پاڼه تازه کړئ.','درخواست‌های جاری، تاریخ‌ها و بررسی سند را کنترل کنید. صفحه را تازه کنید.'],
 failed:['Refresh before retrying.','له بیا هڅې مخکې پاڼه تازه کړئ.','قبل از تلاش دوباره صفحه را تازه کنید.']
};
@Component({selector:'app-scholarships',standalone:true,imports:[FormsModule],templateUrl:'./scholarships.html',styleUrl:'./scholarships.scss'})
export class Scholarships{
 private root=environment.apiUrl.replace(/\/+$/,'')+'/finance/scholarships';
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 office=inject(AcademyAuthService).role()==='admin';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 page=signal<Page|null>(null);busy=signal(false);message=signal('');
 filters=['all','submitted','verified','future','active','expired','rejected'];
 state='all';editing=false;selected:Entry|null=null;
 kind='general';reason='';file:File|null=null;start='';finish='';percent='';downloaded='';
 constructor(){void this.load();}
 t(k:string){return labels[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 get points(){return /^\d{1,3}(\.\d{1,2})?$/.test(this.percent)?Math.round(Number(this.percent)*100):0;}
 open(row:Entry|null){
   this.editing=true;this.selected=row;this.file=null;this.kind=row?.kind??'general';this.reason='';
   this.start=this.page()?.today??'';this.finish='';this.percent='';this.downloaded='';this.message.set('');
 }
 close(){this.editing=false;this.selected=null;this.file=null;this.reason='';}
 pick(input:HTMLInputElement){
   const f=input.files?.[0];this.file=null;this.message.set('');
   if(!f)return;
   if(f.size>5242880||f.type!=='application/pdf'){input.value='';this.message.set('invalid');return;}
   this.file=f;
 }
 async load(n=1,action='',state=this.state){
   if(this.busy())return;
   const r=this.selected;
   let body:unknown;
   if(action==='apply'){
     if(!this.file||!this.reason.trim())return;
     const form=new FormData();form.append('kind',this.kind);form.append('reason',this.reason.trim());
     if(r)form.append('renewalOf',r.id);
     form.append('file',this.file);body=form;
   }else if(action&&action!=='download'){
     if(!r)return;
     const approval=action==='approved';
     if(approval&&(!this.start||this.finish<this.start||this.points<1||this.points>10000))return;
     if(!window.confirm([r.name,r.studentCode,this.t(approval?'approve':action==='verified'?'verify':'reject'),
       approval?this.percent+'% · '+this.start+' — '+this.finish:''].join('\n')))return;
     body={action,...(action==='verified'?{}:{reason:this.reason.trim()}),...(approval?{points:this.points,start:this.start,finish:this.finish}:{})};
   }
   this.busy.set(true);this.message.set('');
   try{
     if(action==='download'&&r){
       const blob=await firstValueFrom(this.http.get(this.root+'/office/'+r.id+'/document',{responseType:'blob'})
         .pipe(timeout(135000),takeUntilDestroyed(this.destroy)));
       const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='evidence-'+r.id+'.pdf';a.click();
       setTimeout(()=>URL.revokeObjectURL(a.href),30000);this.downloaded=r.id;return;
     }
     if(action){
       const path=this.office?'/office/'+r?.id+'/review':'/me';
       await firstValueFrom(this.http.post(this.root+path,body).pipe(timeout(135000),takeUntilDestroyed(this.destroy)));
       this.close();this.page.set(null);this.message.set('saved');state=action==='verified'?'verified':'all';n=1;
     }
     const result=await firstValueFrom(this.http.get<Page>(this.root+(this.office?'/office':'/me'),{params:{page:n,state}})
       .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
     this.state=state;this.page.set(result);
   }catch(e){
     const code=e instanceof HttpErrorResponse?e.status:0;
     this.message.set(code===503?'scan':code===409?'conflict':code===400||code===413?'invalid':'failed');
   }finally{this.busy.set(false);}
 }
}
