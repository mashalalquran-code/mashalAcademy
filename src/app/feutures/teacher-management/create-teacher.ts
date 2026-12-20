import { Component, ChangeDetectionStrategy, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TeacherApiService, type Lookup, type RegisteredTeacher, type TeacherRequest } from './teacher-api.service';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
@Component({ selector: 'app-create-teacher', standalone: true, imports: [ReactiveFormsModule, RouterLink], templateUrl: './create-teacher.html', styleUrl: './teacher-management.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CreateTeacher {
 private readonly fb = inject(FormBuilder).nonNullable;
 private readonly api = inject(TeacherApiService);
 private readonly destroy = inject(DestroyRef);
 private readonly auth = inject(AcademyAuthService);
 readonly genders = signal<Lookup[]>([]); readonly types = signal<Lookup[]>([]);
 readonly loading = signal(false); readonly saving = signal(false); readonly ready = signal(false);
 readonly error = signal(''); readonly result = signal<RegisteredTeacher | null>(null);
 readonly languages = [{code:'en',name:'English'},{code:'ps',name:'Pashto'},{code:'fa',name:'Dari'},{code:'ar',name:'Arabic'}];
 readonly defaultTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kabul';
 readonly today = new Date().toLocaleDateString('en-CA');
 readonly form = this.fb.group({ firstName:['',[Validators.required, Validators.maxLength(100),Validators.pattern(/\S/)]], lastName:['',Validators.maxLength(100)], email:['',[Validators.required,Validators.email,Validators.maxLength(254)]], username:['',[Validators.required,Validators.pattern(/^[a-z0-9][a-z0-9.-]*$/i),Validators.minLength(3),Validators.maxLength(50)]], gender:['',Validators.required], dateOfBirth:[''], phone:['',Validators.pattern(/^\+[1-9]\d{6,14}$/)], preferredLanguage:['en',Validators.required], timezone:[this.defaultTimezone,[Validators.required,Validators.maxLength(64)]], employmentType:['',Validators.required], notes:['',Validators.maxLength(1000)], country:['',Validators.maxLength(100)], state:['',Validators.maxLength(100)], city:['',Validators.maxLength(100)], addressLine:['',Validators.maxLength(1000)] });
 constructor(){ this.load(); }
 load(){ if(this.loading() || this.saving()) return; this.ready.set(false); this.loading.set(true); this.error.set(''); const session = this.auth.sessionId(); forkJoin({ genders: this.api.genders(), types: this.api.employmentTypes() }).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.loading.set(false))).subscribe({next:r=>{if(session!==this.auth.sessionId())return; if(!r.genders.success || !r.types.success || !r.genders.data.length || !r.types.data.length){this.error.set('Registration lookups are unavailable.');return;} this.genders.set(r.genders.data);this.types.set(r.types.data);this.ready.set(true);},error:e=>this.error.set(this.message(e))}); }
 submit(){ if(this.saving() || !this.ready() || this.result())return; this.form.markAllAsTouched(); if(this.form.invalid)return; const v=this.form.getRawValue(); const clean=(s:string)=>s.trim() || undefined; if(!this.genders().some(x=>x.code===v.gender)||!this.types().some(x=>x.code===v.employmentType)){this.error.set('Select an available gender and employment type.');return;} if((v.city.trim() || v.state.trim() || v.addressLine.trim()) && !v.country.trim()){this.error.set('Country is required when entering an address.');return;} try{new Intl.DateTimeFormat('en',{timeZone:v.timezone.trim()});}catch{this.error.set('Enter a valid IANA timezone.');return;} const payload:TeacherRequest={account:{email:v.email.trim().toLowerCase(),username:v.username.trim().toLowerCase(),notes:clean(v.notes)},personal:{firstName:v.firstName.trim(),lastName:clean(v.lastName),gender:v.gender,dateOfBirth:clean(v.dateOfBirth),phone:clean(v.phone),preferredLanguage:v.preferredLanguage,timezone:v.timezone.trim()},employmentType:v.employmentType,...(v.country.trim()?{address:{kind:'home',country:v.country.trim(),state:clean(v.state),city:clean(v.city),addressLine:clean(v.addressLine)}}:{})}; this.error.set('');this.saving.set(true);const session=this.auth.sessionId();this.api.create(payload).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.saving.set(false))).subscribe({next:r=>{if(session!==this.auth.sessionId())return;if(r.success&&r.data)this.result.set(r.data);else this.error.set(r.message||'Registration unsuccessful.');},error:e=>this.error.set(this.message(e))}); }
 reset(){this.result.set(null);this.error.set('');this.form.reset({preferredLanguage:'en',timezone:this.defaultTimezone});}
 private message(e:any):string {const m=e?.error?.message;return Array.isArray(m)?m.join(' · '):typeof m==='string'?m:'Request failed. Check your connection and permissions.';}
}
