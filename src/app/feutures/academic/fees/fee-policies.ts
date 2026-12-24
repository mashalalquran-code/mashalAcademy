import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {PermissionService} from '../../../shared/authorization/services/permission.service';

interface Draft {
 code:string;version:number;title:string;cycle:string;audience:string;currency:string;courseId:string|null;
 base:string;discount:string;value:string;trialDays:number|null;effectiveFrom:string;enabled:boolean;reason:string;
}
interface Fee extends Draft{
 id:string;net:string;courseName:string|null;username:string;
 activeVersion:number|null;activeEnabled:boolean|null;activeCurrency:string|null;activeNet:string|null;
}
interface Page {
 page:number;more:boolean;day:string;canWrite:boolean;data:Fee[];
 settings:{currency:string;today:string;timeZone:string};
 currencies:{code:string;minorDigits:number}[];
 courses:{id:string;code:string;nameEn:string;namePs:string|null;nameFa:string|null}[];
}
const words:Record<string,string[]>={
 heading:['Fee policies','د فیسونو پالیسۍ','پالیسی فیس‌ها'],
 new:['New policy','نوې پالیسي','پالیسی جدید'],edit:['New version','نوې نسخه','نسخه جدید'],
 code:['Policy code','د پالیسۍ کوډ','کد پالیسی'],title:['Name','نوم','نام'],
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
 enabled:['Enabled','فعاله','فعال'],disabled:['Disabled','غیرفعاله','غیرفعال'],
 day:['Rate on date','د ټاکلې نېټې فیس','فیس در تاریخ'],date:['Effective from','د پلي کېدو نېټه','تاریخ اجرا'],
 latest:['Latest version','وروستۍ نسخه','آخرین نسخه'],history:['History','مخینه','تاریخچه'],
 search:['Search latest policies','وروستۍ پالیسۍ ولټوئ','جستجوی آخرین نسخه‌ها'],
 refresh:['Refresh','تازه کول','تازه‌سازی'],save:['Publish','خپرول','نشر'],cancel:['Close','تړل','بستن'],
 previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی'],empty:['No policies found','پالیسي ونه موندل شوه','پالیسی یافت نشد'],
 busy:['Please wait…','لږ صبر وکړئ…','لطفاً صبر کنید…'],saved:['Version published','نسخه خپره شوه','نسخه نشر شد'],
 confirm:['Publish this version?','دا نسخه خپروئ؟','این نسخه نشر شود؟'],
 conflict:['Check the code, latest version, date, course and currency.','کوډ، وروستۍ نسخه، نېټه، کورس او اسعار وګورئ.','کد، آخرین نسخه، تاریخ، کورس و واحد پول را بررسی کنید.'],
 invalid:['Check all fields and decimal places.','ټول معلومات او اعشاري شمېرې وګورئ.','معلومات و ارقام اعشاری را بررسی کنید.'],
 failed:['Refresh before retrying.','له بیا هڅې مخکې پاڼه تازه کړئ.','پیش از تلاش دوباره صفحه را تازه کنید.'],
 hint:['A new version on the same date replaces the earlier rate for that date.',
 'د یوې نېټې لپاره وروستۍ خپره شوې نسخه پلي کېږي.','در یک تاریخ، آخرین نسخه نشر شده اجرا می‌شود.']
};
@Component({selector:'app-fee-policies',standalone:true,imports:[FormsModule],templateUrl:'./fee-policies.html',styleUrl:'./fee-policies.scss'})
export class FeePolicies {
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private permissions=inject(PermissionService);
 private url=environment.apiUrl.replace(/\/+$/,'')+'/finance/fee-policies';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 page=signal<Page|null>(null);busy=signal(false);error=signal('');saved=signal(false);
 versions=signal<Fee[]>([]);open='';query='';day='';minimum='';draft:Draft|null=null;
 constructor(){void this.load();}
 t(k:string){return words[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 get manage(){return this.page()?.canWrite&&this.permissions.hasPermission('finance.fees.manage');}
 async load(n=1,save=false){
   if(this.busy())return;
   const d=this.draft;
   if(save&&(!d||!this.manage||!window.confirm(d.code+' · '+d.effectiveFrom+' · '+this.t(this.draft?.enabled?'enabled':'disabled')+'\n'+this.t('confirm'))))return;
   this.busy.set(true);this.error.set('');this.saved.set(false);
   try{
     if(save&&d){
       const data={...d,code:d.code.trim().toUpperCase(),value:['none','waiver'].includes(d.discount)?'0':d.value};
       await firstValueFrom(this.http.post(this.url,data).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
       this.saved.set(true);this.draft=null;this.query=data.code;this.day=d.effectiveFrom;
     }
     const params:Record<string,string>={page:String(n)};
     if(this.query.trim())params['q']=this.query.trim();
     if(this.day)params['date']=this.day;
     const result=await firstValueFrom(this.http.get<Page>(this.url,{params}).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
     this.day=result.day;this.page.set(result);this.open='';
   }catch(e){
     const status=e instanceof HttpErrorResponse?e.status:0;
     if(!this.draft)this.page.set(null);
     this.error.set(status===409?'conflict':status===400?'invalid':'failed');
   }finally{this.busy.set(false);}
 }
 edit(p:Page,r?:Fee){
   this.saved.set(false);this.error.set('');this.open='';
   this.minimum=r&&r.effectiveFrom>p.settings.today?r.effectiveFrom:p.settings.today;
   this.draft={code:r?.code??'',version:r?.version??0,title:r?.title??'',cycle:r?.cycle??'monthly',
     audience:r?.audience??'individual',currency:r?.currency??p.settings.currency,courseId:r?.courseId??null,
     base:r?.base??'',discount:r?.discount??'none',value:r?.value??'',trialDays:r?.trialDays??0,
     effectiveFrom:this.minimum,enabled:r?.enabled??true,reason:''};
 }
 change(d:Draft,k:string){
   if(d.audience==='trial'&&k!=='trial')d.discount='none';
   d.audience=k;d.trialDays=k==='trial'?null:0;
   if(k==='trial')d.discount='waiver';
 }
 async history(code:string){
   if(this.open===code){this.open='';return;}
   this.busy.set(true);this.error.set('');this.open='';
   try{
     const r=await firstValueFrom(this.http.get<{data:Fee[]}>(this.url+'/'+code+'/history').pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
     this.versions.set(r.data);this.open=code;
   }catch{this.error.set('failed');}finally{this.busy.set(false);}
 }
 preview(d:Draft){
   const digits=this.page()?.currencies.find(c=>c.code===d.currency)?.minorDigits;
   if(digits===undefined)return '—';
   function units(s:string,n:number){
     if(!/^\d+(?:\.\d+)?$/.test(s)||s.length>25)return 0n;
     const [a='0',b='']=s.split('.');
     return b.length>n?0n:BigInt(a+b.padEnd(n,'0'));
   }
   const amount=units(d.base,digits);
   if(amount<=0n||amount>999999999999999999n)return '—';
   let net=amount;
   if(d.discount==='waiver')net=0n;
   if(d.discount==='fixed'||d.discount==='percent'){
     const v=units(d.value,d.discount==='fixed'?digits:2);
     if(!v||(d.discount==='fixed'?v>amount:v>10000n))return '—';
     net-=d.discount==='fixed'?v:(amount*v+5000n)/10000n;
   }
   const value=net.toString().padStart(digits+1,'0');
   return (digits?value.slice(0,-digits)+'.'+value.slice(-digits):value)+' '+d.currency;
 }
}
