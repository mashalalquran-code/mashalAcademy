import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Observable, forkJoin, finalize, concatMap, EMPTY } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AcademyAuthService } from '../../shared/services/academy-auth.service';
import { ContractApiService, ContractRecord, DocumentType, DocumentRecord, Eligibility } from './contract-api.service';
@Component({selector:'app-contract-portal',standalone:true,templateUrl:'./contract-portal.html',styleUrls:['./teacher-management.scss','./contracts.scss']})
export class ContractPortal {
 private api=inject(ContractApiService);private destroy=inject(DestroyRef);private auth=inject(AcademyAuthService);
 types=signal<DocumentType[]>([]);documents=signal<DocumentRecord[]>([]);contracts=signal<ContractRecord[]>([]);busy=signal(false);error=signal('');eligibility=signal<Eligibility|null>(null);
 constructor(){this.load();}
 private run<T>(request:Observable<T>,next:(v:T)=>void){if(this.busy())return;const session=this.auth.sessionId();this.busy.set(true);this.error.set('');request.pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:v=>{if(session===this.auth.sessionId()){next(v);}},error:e=>{if(session===this.auth.sessionId()){const m=e?.error?.message;this.error.set(Array.isArray(m)?m.join(' · '):typeof m==='string'?m:'Request failed.');}}});}
 private records(){return forkJoin({types:this.api.types(),documents:this.api.documents(),contracts:this.api.mine(),eligibility:this.api.myEligibility()});}
 private apply(r:{types:{data:DocumentType[]};documents:{data:DocumentRecord[]};contracts:{data:ContractRecord[]};eligibility:{data:Eligibility}}){this.types.set(r.types.data);this.documents.set(r.documents.data);this.contracts.set(r.contracts.data);this.eligibility.set(r.eligibility.data);}
 load(){this.run(this.records(),r=>this.apply(r));}
 approved(code:string){return this.documents().some(d=>d.documentType===code&&d.status==='approved');}
 pending(code:string){return this.documents().some(d=>d.documentType===code&&d.status==='submitted');}
 upload(kind:'documents'|'contracts',id:string,input:HTMLInputElement){if(this.busy()||(kind==='documents'&&(this.approved(id)||this.pending(id))))return;const file=input.files?.[0];if(!file)return;if(file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.pdf')){this.error.set('Select a PDF no larger than 10 MB.');return;}const session=this.auth.sessionId();this.run(this.api.upload(kind,id,file).pipe(concatMap(()=>{if(session!==this.auth.sessionId())return EMPTY;input.value='';return this.records();})),r=>this.apply(r));}
 saveTerms(c:ContractRecord){const url=URL.createObjectURL(new Blob([c.termsSnapshot],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`agreement-v${c.version}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
