import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DirectoryApiService, TeacherRow, TeacherProfile } from './directory-api.service';
import { PermissionService } from '../../shared/authorization/services/permission.service';
@Component({standalone:true,selector:'app-teacher-directory',imports:[FormsModule,RouterLink,DatePipe],templateUrl:'./teacher-directory.html',styleUrls:['./teacher-management.scss','./directory.scss']})
export class TeacherDirectory {
 private api=inject(DirectoryApiService);private destroy=inject(DestroyRef);readonly permissions=inject(PermissionService);
 rows=signal<TeacherRow[]>([]);profile=signal<TeacherProfile|null>(null);busy=signal(false);error=signal('');more=signal(false);offset=signal(0);statuses=signal<{code:string;name:string}[]>([]);employmentTypes=signal<{code:string;name:string}[]>([]);
 search='';status='';employment=''; private applied={search:'',status:'',employment:''};
 constructor(){this.api.lookups().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.statuses.set(r.data.statuses);this.employmentTypes.set(r.data.employment);},error:()=>this.error.set('Unable to load filters.')});this.load(0);}
 load(offset:number){if(this.busy())return;this.busy.set(true);this.error.set('');this.profile.set(null);this.rows.set([]);this.more.set(false);(offset===0 ? (this.applied={search:this.search,status:this.status,employment:this.employment}) : this.applied);this.api.list(this.applied.search,this.applied.status,this.applied.employment,offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>{this.rows.set(r.data);this.more.set(r.hasMore);this.offset.set(offset);},error:()=>this.error.set('Unable to load teachers. Please retry.')});}
 open(id:string){if(this.busy())return;this.busy.set(true);this.profile.set(null);this.error.set('');this.api.profile(id).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:r=>this.profile.set(r.data),error:()=>this.error.set('Unable to load teacher profile.')});}
}
