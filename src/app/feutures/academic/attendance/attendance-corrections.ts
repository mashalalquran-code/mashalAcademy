import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {AcademyAuthService} from '../../../shared/services/academy-auth.service';
import {words} from '../classes/class-labels';

interface Item {
  id:string; classCode:string; startsAt:string; nameEn:string; namePs:string|null; nameFa:string|null;
  status:string; participantRole:string; deadline:string; version?:string; name?:string; username?:string;
  previousStatus?:string; requestedStatus?:string; reason?:string; evidence?:string;
  createdAt?:string; reviewedAt?:string; decisionReason?:string; reviewer?:string;
}
interface Page {data:Item[];page:number;more:boolean}
const labels:Record<string,string[]>={
 ...words,
 office:['Attendance reviews','د حاضرۍ غوښتنې','بررسی حاضری'],
 mine:['My corrections','زما د سمون غوښتنې','درخواست‌های اصلاح من'],
 eligible:['Request a correction','د سمون غوښتنه','درخواست اصلاح'],
 history:['Request history','د غوښتنو مخینه','تاریخچه درخواست‌ها'],
 hint:['Only marked lessons within the correction period appear here.','یوازې هغه درسونه ښکاري چې حاضري یې ثبت شوې او د سمون وخت یې پاتې دی.','تنها درس‌های ثبت شده در مهلت اصلاح نمایش داده می‌شوند.'],
 until:['Submit by','وروستی وخت','مهلت ارسال'],
 present:['Present','حاضر','حاضر'],absent:['Absent','غیرحاضر','غایب'],excused:['Excused','موجه غیرحاضري','غیابت موجه'],
 late:['Late','ناوخته','ناوقت'],left_early:['Left early','وختي وتلی','خروج زودهنگام'],
 teacher:['Teacher','استاد','استاد'],student:['Student','زده‌کوونکی','شاگرد'],
 pending:['Pending','تر کتنې لاندې','در انتظار'],approved:['Approved','منل شوې','تأیید شده'],rejected:['Rejected','رد شوې','رد شده'],
 approve:['Approve','منل','تأیید'],reject:['Reject','ردول','رد'],
 reason:['Reason','دلیل','دلیل'],evidence:['Evidence or reference (optional text)','شواهد یا حواله (اختیاري متن)','شواهد یا مرجع (متن اختیاری)'],
 target:['Requested status','غوښتل شوی حالت','وضعیت درخواستی'],
 review:['Review','کتنه','بررسی'],reply:['Decision reason visible to applicant','د پرېکړې دلیل غوښتونکي ته ښکاري','دلیل تصمیم برای درخواست‌کننده نمایش داده می‌شود'],
 send:['Submit request','غوښتنه ولېږئ','ارسال درخواست'],cancel:['Cancel','لغوه','انصراف'],
 details:['Request details','د غوښتنې جزیات','جزئیات درخواست'],
 confirm:['Save this final decision?','وروستۍ پرېکړه ثبتوئ؟','تصمیم نهایی ثبت شود؟'],
 empty:['No matching records','ریکارډ نشته','موردی یافت نشد'],
 saved:['Saved','ثبت شو','ثبت شد'],busy:['Processing…','لږ صبر وکړئ…','لطفاً صبر کنید…'],
 conflict:['Record changed or deadline passed. Refresh.','ریکارډ بدل شوی یا وخت تېر دی. پاڼه تازه کړئ.','رکورد تغییر کرده یا مهلت گذشته است. تازه کنید.'],
 failed:['Refresh to check the latest status before retrying.','له بیا هڅې مخکې حالت تازه کړئ.','پیش از تلاش دوباره وضعیت را تازه کنید.'],
 refresh:['Refresh','تازه کول','تازه‌سازی'],previous:['Previous','مخکینی','قبلی'],next:['Next','بل','بعدی'],
 all:['All','ټول','همه']
};

@Component({
 selector:'app-attendance-corrections',standalone:true,imports:[DatePipe,FormsModule],
 templateUrl:'./attendance-corrections.html',styleUrl:'./attendance-corrections.scss'
})
export class AttendanceCorrections {
 private http=inject(HttpClient);
 private destroy=inject(DestroyRef);
 private root=environment.apiUrl.replace(/\/+$/,'')+'/academic/attendance-corrections';
 private role=inject(AcademyAuthService).role();
 readonly office=this.role==='admin'||this.role==='hr';
 lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
 statuses=['present','late','left_early','absent','excused'];
 filters=['pending','approved','rejected','all'];
 filter=this.office?'pending':'all';
 available=signal<Page|null>(null);
 requests=signal<Page|null>(null);
 busy=signal(false); notice=signal(''); error=signal('');
 selected:Item|null=null;
 target='';reason='';evidence='';
 constructor(){void this.load();}
 t(k:string){return labels[k]?.[this.lang]??k;}
 title(r:Item){return (this.lang===1?r.namePs:this.lang===2?r.nameFa:r.nameEn)||r.nameEn;}
 language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
 choose(r:Item|null){
   this.selected=r;this.target='';this.reason='';this.evidence='';this.notice.set('');this.error.set('');
 }
 private get(path:string,page:number,status='all'){
   const params:Record<string,string>={page:String(page),limit:'10'};
   if(status!=='all')params['status']=status;
   return firstValueFrom(this.http.get<Page>(this.root+path,{params}).pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
 }
 async load(page=1,availablePage=1,action='',filter=this.filter){
   if(this.busy())return;
   const row=this.selected;
   if(action&&(!row||!this.reason.trim()||(!this.office&&!this.target)))return;
   if(action&&this.office&&!window.confirm(row?.username+' · '+row?.classCode+' · '+this.t(action)+'\n'+this.t('confirm')))return;
   this.busy.set(true);this.notice.set('');this.error.set('');
   try{
     if(action&&row){
       const data=this.office?{decision:action,reason:this.reason.trim()}:
         {attendanceId:row.id,version:row.version,requestedStatus:this.target,reason:this.reason.trim(),evidence:this.evidence.trim()||null};
       await firstValueFrom(this.http.post(this.root+(this.office?'/office/'+row.id+'/decision':''),data)
         .pipe(timeout(20000),takeUntilDestroyed(this.destroy)));
       this.choose(null);this.notice.set('saved');
       if(!this.office)filter='pending';
     }
     this.filter=filter;
     const [list,open]=await Promise.all([this.get(this.office?'/office':'/me',page,filter),
       this.office?null:this.get('/eligible',availablePage)]);
     this.requests.set(list);this.available.set(open);this.selected=null;
   }catch(e){
     this.error.set(e instanceof HttpErrorResponse&&e.status===409?'conflict':'failed');
     this.requests.set(null);this.available.set(null);this.selected=null;
   }finally{this.busy.set(false);}
 }
}
