import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {PermissionService} from '../../../shared/authorization/services/permission.service';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
interface Person{id:string;name:string;username:string;studentCode?:string}
interface Child{id:string;name:string;studentCode:string;position:number|null;points:number|null;endedAt:string|null;linkedAt:string;reason?:string;endReason?:string}
interface Fee{id:string;studentCode:string;code:string;start:string;finish:string;ruleVersion:number;childPosition:number;siblingPoints:number;base:string;net:string;currency:string;cycle:string}
interface Family{owner:Person;children:Child[];fees:Fee[]}
interface Rule{version:number;tiers:number[];reason:string;username?:string;createdAt:string}
interface Page{page:number;more:boolean;data:Person[]}
const labels:Record<string,string[]>={
 title:['Family fees','د کورنۍ فیسونه','فیس خانواده'],parents:['Parents','والدین','والدین'],
 find:['Name, username or student code','نوم، کارن نوم یا د زده‌کوونکي کوډ','نام، نام کاربری یا کد شاگرد'],
 search:['Search','لټون','جستجو'],rules:['Sibling discounts','د وروڼو او خویندو تخفیف','تخفیف خواهران و برادران'],
 info:['Enter percentages in linking order. Only enrolled children count. The last tier repeats. The larger discount applies.',
 'سلنې د تړلو په ترتیب ولیکئ. یوازې په فعال ټولګي کې شامل ماشومان شمېرل کېږي. وروستۍ سلنه تکرارېږي. لوی تخفیف پلي کېږي.',
 'فیصدی‌ها به ترتیب پیوند است. فقط فرزندان شامل صنف فعال حساب می‌شوند. آخرین فیصدی تکرار می‌شود. تخفیف بیشتر تطبیق می‌شود.'],
 add:['Add tier','بله درجه','افزودن درجه'],remove:['Remove last','وروستۍ لرې کړئ','حذف آخرین'],
 child:['Child','ماشوم','فرزند'],publish:['Publish','خپرول','نشر'],reason:['Reason','دلیل','دلیل'],
 link:['Link selected children','ټاکلي ماشومان وتړئ','پیوند فرزندان انتخابی'],unlink:['End link','تړاو ختم کړئ','قطع پیوند'],
 verify:['Verify the guardian relationship before linking. The parent can see new family rates.',
 'له تړلو مخکې د سرپرست اړیکه تایید کړئ. سرپرست نوي کورني فیسونه لیدلای شي.',
 'قبل از پیوند، رابطه سرپرست را بررسی کنید. سرپرست نرخ‌های جدید خانواده را می‌بیند.'],
 ended:['Unlinked','تړاو ختم شوی','پیوند قطع شده'],inactive:['Outside current ranking','اوس په ترتیب کې نشته','بیرون از ترتیب فعلی'],
 history:['Family rate history','د کورني فیس مخینه','تاریخچه نرخ خانواده'],
 note:['Rates per cycle, not a balance. Percentages show the sibling tier.','مبلغ د هرې دورې نرخ دی. سلنه د ماشوم د ترتیب تخفیف ښيي.','مبلغ نرخ هر دوره است. فیصدی مربوط به درجه فرزند است.'],
 empty:['No records','ریکارډ نشته','رکوردی نیست'],refresh:['Refresh','تازه کول','تازه‌سازی'],
 next:['Next','بل','بعدی'],previous:['Previous','مخکینی','قبلی'],wait:['Please wait…','لږ صبر وکړئ…','لطفاً صبر کنید…'],
 saved:['Saved','ثبت شو','ثبت شد'],failed:['Check account verification, dates and links. Refresh before retrying.',
 'د حساب تایید او تړاو وګورئ. تر بیا هڅې مخکې پاڼه تازه کړئ.','تأیید حساب و پیوند را بررسی و صفحه را تازه کنید.'],
 invalid:['Enter a reason and percentages from 0 to 100.','دلیل او له صفر تر سلو سلنې ولیکئ.','دلیل و فیصدی از صفر تا صد وارد کنید.'],
 monthly:['Monthly','میاشتنی','ماهانه'],lesson:['Per lesson','هر درس','هر درس'],course:['Per course','هر کورس','هر کورس']
};
@Component({selector:'app-family-fees',standalone:true,imports:[FormsModule],templateUrl:'./family-fees.html',styleUrl:'./family-fees.scss'})
export class FamilyFees{
 private role=inject(AcademyAuthService).role();
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private permissions=inject(PermissionService);
 mine=this.role==='parent';
 get manage(){return this.role==='admin'&&this.permissions.hasPermission('finance.family.manage');}
 private root=environment.apiUrl.replace(/\/+$/,'')+'/finance/families';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 family=signal<Family|null>(null);page=signal<Page|null>(null);rules=signal<Rule[]>([]);
 busy=signal(false);message=signal('');
 chosen:Person[]=[];tiers:string[]=[];query='';reason='';parent='';mode='list';
 constructor(){void this.load(this.mine?'family':'list');}
 t(k:string){return labels[k]?.[this.lang]??k;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 percent(a:number[]){return a.map(v=>v/100+'%').join(' · ');}
 contains(p:Person){return this.chosen.some(c=>c.id===p.id);}
 toggle(p:Person){this.chosen=this.contains(p)?this.chosen.filter(c=>c.id!==p.id):[...this.chosen,p];}
 private get<T>(path:string){return firstValueFrom(this.http.get<T>(this.root+path).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));}
 async load(mode:string,n=1,parent=this.parent,action='',child?:Child){
   if(this.busy())return;
   const owner=this.family()?.owner;
   let path='',body:unknown,summary='';
   if(action){
     const reason=this.reason.trim();
     if(!this.manage||!reason){this.message.set('invalid');return;}
     if(action==='publish'){
       if(this.tiers.some(x=>!/^\d{1,3}(\.\d{1,2})?$/.test(x)||Number(x)>100)){this.message.set('invalid');return;}
       const tiers=this.tiers.map(x=>Math.round(Number(x)*100));
       path='/rules';body={reason,version:this.rules()[0]?.version,tiers};summary=this.percent(tiers);
     }else{
       if(!owner)return;
       summary=owner.name+' · '+owner.username+'\n';
       if(child){path='/links/'+child.id+'/end';body={reason};summary+=child.name+' · '+child.studentCode;}
       else{path='/links';body={reason,parentId:parent,students:this.chosen.map(c=>c.id)};
         summary+=this.chosen.map(c=>c.name+' · '+c.studentCode).join('\n');}
     }
     if(!window.confirm(this.t(action)+'?\n'+summary))return;
   }
   this.busy.set(true);this.message.set('');
   try{
     if(action){
       await firstValueFrom(this.http.post(this.root+path,body).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
       this.reason='';this.chosen=[];this.query='';this.message.set('saved');
     }
     if(this.mode!==mode||parent!==this.parent){
       this.chosen=[];this.query='';this.reason='';this.family.set(null);this.page.set(null);this.rules.set([]);
     }
     this.mode=mode;this.parent=parent;
     if(mode==='rules'){
       const result=await this.get<{data:Rule[]}>('/rules');
       this.tiers=(result.data[0]?.tiers??[0]).map(v=>String(v/100));
       this.rules.set(result.data);
     }else{
       if(mode==='family')this.family.set(await this.get<Family>(this.mine?'/me':'/profile/'+parent));
       if(mode==='list'||this.manage)this.page.set(await this.get<Page>('?kind='+(mode==='list'?'parent':'student')+'&page='+n+'&q='+encodeURIComponent(this.query.trim())));
     }
   }catch{
     this.message.set('failed');this.family.set(null);this.page.set(null);this.rules.set([]);
   }finally{this.busy.set(false);}
 }
}
