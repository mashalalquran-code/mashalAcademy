import { Injectable, inject } from '@angular/core';
import { first, timeout, type Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
export interface Template {id:string;code:string;title:string;version:number;body:string;}
export interface DocumentType {code:string;name:string;isRequired:boolean;}
export interface DocumentRecord {id:string;documentType:string;status:string;reviewNote:string|null;}
export interface ContractRecord {id:string;version:number;status:string;title?:string;termsSnapshot:string;startDate:string;endDate:string|null;reviewNote?:string|null;}
export interface Eligibility {accountReady:boolean;loginAllowedByPolicy:boolean;prerequisitesMet:boolean;canReceiveNewStudents:boolean;reasons:string[];status:string;loginReady:boolean;contractReady:boolean;missingDocuments:string[];canActivate:boolean;canTeach:boolean;}
export interface ReviewData {teacher:{userId:string;teacherCode:string;status:string};documents:DocumentRecord[];contracts:ContractRecord[];}
interface Result<T>{success:boolean;data:T;}
@Injectable({providedIn:'root'})
export class ContractApiService {
 private http=inject(HttpClient); private base=environment.apiUrl.replace(/\/+$/,'');
 private once<T>(request:Observable<T>):Observable<T>{
  return request.pipe(timeout({first:150000}),first());
 }
 templates(){return this.once(this.http.get<Result<Template[]>>(`${this.base}/teacher-contracts/templates`));}
 createTemplate(body:{code:string;title:string;body:string}){return this.once(this.http.post<Result<Template>>(`${this.base}/teacher-contracts/templates`,body));}
 issue(id:string,body:{templateId:string;startDate:string;endDate?:string}){return this.once(this.http.post<Result<ContractRecord>>(`${this.base}/teacher-contracts/teachers/${encodeURIComponent(id)}/issue`,body));}
 mine(){return this.once(this.http.get<Result<ContractRecord[]>>(`${this.base}/teacher-contracts/me`));}
 types(){return this.once(this.http.get<Result<DocumentType[]>>(`${this.base}/teacher-uploads/document-types`));}
 documents(){return this.once(this.http.get<Result<DocumentRecord[]>>(`${this.base}/teacher-uploads/documents/me`));}
 upload(kind:'documents'|'contracts',id:string,file:File){const data=new FormData();data.append('file',file);return this.once(this.http.post<Result<unknown>>(`${this.base}/teacher-uploads/${kind}/${encodeURIComponent(id)}${kind==='contracts'?'/submit':''}`,data));}
 reviewData(id:string){return this.once(this.http.get<Result<ReviewData>>(`${this.base}/teacher-reviews/teachers/${encodeURIComponent(id)}`));}
 myEligibility(){return this.once(this.http.get<Result<Eligibility>>(`${this.base}/teacher-reviews/me/eligibility`));}
 eligibility(id:string){return this.once(this.http.get<Result<Eligibility>>(`${this.base}/teacher-reviews/teachers/${encodeURIComponent(id)}/eligibility`));}
 review(kind:'documents'|'contracts',id:string,decision:'approved'|'rejected',note:string){return this.once(this.http.post<Result<unknown>>(`${this.base}/teacher-reviews/${kind}/${encodeURIComponent(id)}/review`,{decision,note}));}
 download(kind:'documents'|'contracts',id:string){return this.once(this.http.get(`${this.base}/teacher-reviews/${kind}/${encodeURIComponent(id)}/file`,{responseType:'blob'}));}
 activate(id:string){return this.once(this.http.post<Result<unknown>>(`${this.base}/teacher-reviews/teachers/${encodeURIComponent(id)}/activate`,{}));}
}
