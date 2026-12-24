import {Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {RouterLink,ActivatedRoute} from '@angular/router';
import {firstValueFrom,timeout} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {environment} from '../../../../environments/environment';
import {words} from '../classes/class-labels';

interface Entry{
  enrollmentId?:string;name?:string;studentCode?:string;version?:string|null;
  id?:string;classCode?:string;startsAt?:string;nameEn?:string;namePs?:string;nameFa?:string;
  reviewLocked?:boolean;status:string;draft?:string;
}
interface Sheet{
  lesson?:{classCode:string;className:string;startsAt:string;writable:boolean;deadline:string;runStatus:string};
  data:Entry[];page:number;pages:number;
  stats:{total:number;attended:number;absent:number;pending:number;excused:number;percentage:number|null};
}
const labels:Record<string,string[]>={
  ...words,
  reviewLock:['Changes require office review','سمون د دفتر کتنې ته اړتیا لري','تغییر نیاز به بررسی دفتر دارد'],
  attendance:['Student attendance','د زده‌کوونکو حاضري','حاضری شاگردان'],
  mineTitle:['My attendance','زما حاضري','حاضری من'],
  pending:['Pending','ناثبت','ثبت نشده'],present:['Present','حاضر','حاضر'],
  attended:['Attended','ګډون','اشتراک'],absent:['Absent','غیرحاضر','غایب'],
  late:['Late','ناوخته','ناوقت'],excused:['Excused','موجه غیرحاضري','غیابت موجه'],
  left_early:['Left early','وختي وتلی','خروج زودهنگام'],
  rate:['Attendance rate','د حاضرۍ سلنه','فیصدی حاضری'],
  bulk:['Mark all pending present','ټول ناثبت شوي حاضر کړئ','همه ثبت‌نشده‌ها را حاضر کنید'],
  across:['All pages of this lesson','د دې درس په ټولو پاڼو کې','تمام صفحات این درس'],
  locked:['Read only','یوازې د کتلو لپاره','فقط برای مشاهده'],
  until:['Edit until','د سمون وروستی وخت','مهلت ویرایش'],
  summary:['Total','ټول','مجموع'],
  changed:['Record changed or locked. Refresh before retrying.','ریکارډ بدل یا تړل شوی، لېست تازه کړئ.','ریکارد تغییر کرده یا بسته است. صفحه را تازه کنید.'],
  dirty:['Save or undo your change first.','لومړی بدلون ثبت یا بېرته واړوئ.','ابتدا تغییر را ذخیره یا لغو کنید.'],
  undo:['Undo','بېرته ګرځول','لغو'],
  info:['Late and early departures count as attendance. Pending and excused entries are excluded from the rate.',
    'ناوخته راتګ او وختي وتل ګډون شمېرل کېږي. موجه او ناثبت حالتونه په سلنه کې نه حسابېږي.',
    'تأخیر و خروج زودهنگام حضور حساب می‌شوند. غیابت موجه و موارد ثبت نشده در فیصدی شامل نیستند.']
};
@Component({
 selector:'app-student-attendance',standalone:true,imports:[FormsModule,RouterLink,DatePipe],
 templateUrl:'./student-attendance.html',styleUrl:'./student-attendance.scss'
})
export class StudentAttendance{
  private http=inject(HttpClient);
  private destroy=inject(DestroyRef);
  private route=inject(ActivatedRoute);
  private root=environment.apiUrl.replace(/\/+$/,'')+'/academic/student-attendance/';
  id='';
  sheet=signal<Sheet|null>(null);busy=signal(false);error=signal('');saved=signal(false);
  lang=Math.max(0,['0','1','2'].indexOf(localStorage.getItem('academy-office-lang')??'0'));
  statuses=['present','absent','late','excused','left_early'];
  query='';applied='';editing:Entry|null=null;
  private generation=0;
  constructor(){
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params=>{
      this.generation++;this.id=params.get('id')??'';
      this.query='';this.applied='';this.editing=null;this.sheet.set(null);this.busy.set(false);
      void this.load(1);
    });
  }
  t(k:string){return labels[k]?.[this.lang]??k;}
  language(n:number){this.lang=n;localStorage.setItem('academy-office-lang',String(n));}
  title(r:Entry){return (this.lang===1?r.namePs:this.lang===2?r.nameFa:r.nameEn)||r.nameEn;}
  change(r:Entry,value:string){r.draft=value;this.editing=value===r.status?null:r;this.saved.set(false);}
  search(){if(!this.busy()&&!this.editing){this.applied=this.query.trim();void this.load(1);}}
  async load(page:number,body?:object){
    if(this.busy()||(!body&&this.editing))return;
    const gen=this.generation,url=this.root+(this.id||'me');
    this.busy.set(true);this.error.set('');this.saved.set(false);
    try{
      if(body){
        await firstValueFrom(this.http.patch(url,body).pipe(timeout(30000),takeUntilDestroyed(this.destroy)));
        if(gen!==this.generation)return;
        this.editing=null;this.saved.set(true);
      }
      const params:Record<string,string>={limit:'25',page:String(page)};
      if(this.id&&this.applied)params['q']=this.applied;
      const result=await firstValueFrom(this.http.get<Sheet>(url,{params}).pipe(timeout(30000),takeUntilDestroyed(this.destroy)));
      if(gen!==this.generation)return;
      for(const row of result.data)row.draft=row.status;
      this.sheet.set(result);
    }catch(e){
      if(gen!==this.generation)return;
      this.sheet.set(null);this.editing=null;
      const code=e instanceof HttpErrorResponse?e.status:0;
      this.error.set(this.t(code===403||code===404?'denied':code===409?'changed':'failed'));
    }finally{if(gen===this.generation)this.busy.set(false);}
  }
  mark(row:Entry){
    const s=this.sheet();
    if(!s?.lesson?.writable||row!==this.editing||!row.draft||!this.statuses.includes(row.draft))return;
    void this.load(s.page,{enrollmentId:row.enrollmentId,status:row.draft,version:row.version??null});
  }
  all(){
    const s=this.sheet();
    if(!s?.lesson?.writable||!s.stats.pending||this.editing||this.applied||this.query.trim())return;
    if(window.confirm(this.t('bulk')+' · '+s.stats.pending+' · '+this.t('across')+'?'))
      void this.load(s.page,{allPending:true,expectedCount:s.stats.pending});
  }
}
