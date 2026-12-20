import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { InvestigationApiService } from './investigation-api.service';
import { PermissionService } from '../../shared/authorization/services/permission.service';
import { FeedbackApiService, COMPLAINT_STATUSES, PAGE_SIZE, type Complaint, type ComplaintDetail, type ComplaintStatus, type Outcome, type TransitionInput } from './feedback-api.service';

@Component({selector: 'app-office-feedback', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './office-feedback.html', styleUrls: ['./teacher-management.scss', './feedback.scss']})
export class OfficeFeedback {
  private readonly api = inject(FeedbackApiService);
  private readonly destroy = inject(DestroyRef);
  private readonly permissions = inject(PermissionService);
  private readonly investigations = inject(InvestigationApiService);
  private readonly router = inject(Router);
  openingReason = '';
  linkedInvestigation() { return this.selected()?.history.some(h => h.action === 'complaint.investigation_opened') === true; }
  canOpenInvestigation() { const s=this.selected()?.complaint.status; return !this.linkedInvestigation() && (s==='triaged'||s==='under_review') && this.permissions.permissionCodes().includes('teachers.investigations.read') && this.permissions.permissionCodes().includes('teachers.investigations.manage'); }
  openInvestigation() {
    const d=this.selected(); if(!d||this.busy()||!this.canOpenInvestigation()||!this.openingReason.trim()||this.openingReason.trim().length>10000)return;
    this.saving.set(true);this.saveError.set('');
    this.investigations.open(d.complaint.id,this.openingReason.trim()).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.saving.set(false))).subscribe({next:r=>{this.selected.set(null);this.openingReason='';void this.router.navigate(['/teacher-management/investigations'],{queryParams:{case:r.data.id}});},error:()=>{this.selected.set(null);this.saveError.set('Opening could not be confirmed. Reload complaint before retrying.');this.load(this.offset());}});
  }
  readonly records = signal<Complaint[]>([]);
  readonly selected = signal<ComplaintDetail | null>(null);
  readonly listBusy = signal(false);
  readonly detailBusy = signal(false);
  readonly saving = signal(false);
  readonly listError = signal('');
  readonly detailError = signal('');
  readonly saveError = signal('');
  readonly message = signal('');
  readonly offset = signal(0);
  readonly more = signal(false);
  readonly statuses = COMPLAINT_STATUSES;
  readonly pageSize = PAGE_SIZE;
  status = '';
  nextStatus: ComplaintStatus | '' = '';
  outcome: Outcome | '' = '';
  note = '';
  constructor() { this.load(0); }
  canManage() { return this.permissions.permissionCodes().includes('teachers.feedback.manage'); }
  busy() { return this.listBusy() || this.detailBusy() || this.saving(); }
  load(offset = 0) {
    if (this.listBusy()) return;
    this.listBusy.set(true); this.listError.set(''); this.records.set([]); this.more.set(false);
    this.api.office(this.status, offset).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.listBusy.set(false))).subscribe({
      next: r => { this.records.set(r.data); this.offset.set(r.offset); this.more.set(r.hasMore); },
      error: () => this.listError.set('Unable to load complaint queue. Check permissions or retry.'),
    });
  }
  open(id: string) {
    if (this.detailBusy() || this.saving()) return;
    this.selected.set(null); this.detailError.set(''); this.saveError.set(''); this.detailBusy.set(true); this.resetForm();
    this.api.detail(id).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.detailBusy.set(false))).subscribe({
      next: r => this.selected.set(r.data),
      error: () => this.detailError.set('Unable to load this complaint. Select it again to retry.'),
    });
  }
  close() { if (!this.busy()) { this.selected.set(null); this.detailError.set(''); this.saveError.set(''); this.resetForm(); } }
  resetForm() { this.openingReason = ''; this.nextStatus = ''; this.note = ''; this.outcome = ''; }
  allowed(): ComplaintStatus[] {
    if(this.linkedInvestigation()) return [];
    switch (this.selected()?.complaint.status) {
      case 'submitted': return ['triaged'];
      case 'triaged': return ['under_review'];
      case 'under_review': return ['resolved', 'dismissed'];
      default: return [];
    }
  }
  isFinal() { return this.nextStatus === 'resolved' || this.nextStatus === 'dismissed'; }
  outcomes(): Outcome[] { return this.nextStatus === 'dismissed' ? ['unsubstantiated', 'inconclusive'] : ['unsubstantiated', 'inconclusive']; }
  valid() { return this.canManage() && !!this.nextStatus && this.allowed().includes(this.nextStatus) && !!this.note.trim() && this.note.trim().length <= 10000 && (!this.isFinal() || (!!this.outcome && this.outcomes().includes(this.outcome))); }
  save() {
    const selected = this.selected();
    if (!selected || this.busy() || !this.valid() || !this.nextStatus) return;
    const id = selected.complaint.id;
    const body: TransitionInput = {status: this.nextStatus, note: this.note.trim()};
    if (this.isFinal() && this.outcome) body.outcome = this.outcome;
    this.saving.set(true); this.saveError.set(''); this.message.set('');
    this.api.transition(id, body).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.saving.set(false); this.message.set('Complaint status saved.'); this.open(id); this.load(this.offset()); },
      error: () => { this.selected.set(null); this.resetForm(); this.saveError.set('Status change could not be confirmed. Reload the complaint before trying again.'); this.load(this.offset()); },
    });
  }
}
