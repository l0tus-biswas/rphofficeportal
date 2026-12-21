import { ConfirmService } from '../../../../ui/feedback.service';
import { getAppTimezone } from '../../../../services/timezone.service';
import { Component, OnInit, ViewChild, ElementRef, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { OnboardingHubService, AdminOnboardingAgentDetail, OnboardingDocument } from '../../../../services/onboarding-hub.service';
import { ApaEditService, AdminApaEditRequestRow } from '../../../../services/apa-edit.service';

@Component({
  selector: 'app-admin-onboarding-detail',
  templateUrl: './admin-onboarding-detail.component.html',
  styleUrls: ['./admin-onboarding-detail.component.css']
})
export class AdminOnboardingDetailComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  userId = '';
  detail: AdminOnboardingAgentDetail | null = null;
  
  loading = true;
  error = '';
  success = '';
  
  // Action modal state
  selectedDocumentId = '';
  selectedDocumentLabel = '';
  showActionModal = false;
  actionStatus: 'pending' | 'approved' | 'rejected' | 'missing' = 'pending';
  actionComment = '';
  actionLoading = false;
  
  // Bank info state
  bankInfoDocId = '';
  bankInfo: { routingNumber: string; accountNumber: string; accountType: string } | null = null;
  bankInfoLoading = false;

  // Admin upload state
  @ViewChild('adminFileInput') adminFileInput!: ElementRef<HTMLInputElement>;
  uploadingDocTypeId = '';
  uploadLoading = false;

  // APA edit request state
  editReq: AdminApaEditRequestRow | null = null;
  editActionLoading = false;
  editNote = '';
  showEditHistory = false;

  constructor(
    private onboardingHubService: OnboardingHubService,
    private apaEditService: ApaEditService,
    private route: ActivatedRoute,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.userId = this.route.snapshot.params['userId'];
    if (!this.userId) {
      this.router.navigate(['/admin/onboarding']);
      return;
    }
    this.loadDetail();
    this.loadEditRequest();
  }

  loadEditRequest(): void {
    this.apaEditService.getAgentEditRequest(this.userId).subscribe({
      next: (res) => { this.editReq = res.request; },
      error: () => { this.editReq = null; }
    });
  }

  async changeEditAccess(action: 'approve' | 'deny' | 'lock'): Promise<void> {
    if (!this.editReq) return;
    if (action === 'lock' && !(await this.confirmSvc.ask('Lock this application? The agent will no longer be able to edit it.'))) return;
    const id = this.editReq.applicationId;
    const call = action === 'approve' ? this.apaEditService.approve(id, this.editNote)
      : action === 'deny' ? this.apaEditService.deny(id, this.editNote)
      : this.apaEditService.lock(id, this.editNote);

    this.editActionLoading = true;
    this.error = '';
    this.success = '';
    call.subscribe({
      next: (res: any) => {
        this.success = res.message || 'Updated';
        this.editNote = '';
        this.editActionLoading = false;
        this.loadEditRequest();
      },
      error: (err: any) => {
        this.error = err.error?.message || 'Failed to update edit access';
        this.editActionLoading = false;
      }
    });
  }

  loadDetail(): void {
    this.loading = true;
    this.error = '';
    
    this.onboardingHubService.getAdminAgentDetail(this.userId).subscribe({
      next: (response) => {
        this.detail = response;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to load onboarding details';
        this.loading = false;
      }
    });
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'approved': return 'chip chip-success';
      case 'rejected': return 'chip chip-danger';
      case 'missing': return 'chip chip-warning';
      case 'pending': return 'chip chip-info';
      default: return 'chip';
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'approved': return 'bi-check-circle-fill';
      case 'rejected': return 'bi-x-circle-fill';
      case 'missing': return 'bi-exclamation-triangle-fill';
      case 'pending': return 'bi-clock-fill';
      default: return 'bi-circle';
    }
  }

  hasFile(doc: OnboardingDocument | null): boolean {
    return !!(doc?.filePath || doc?.externalLink);
  }

  private guessMimeType(fileName: string): string {
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const types: Record<string, string> = {
      pdf: 'application/pdf',
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp'
    };
    return types[ext] || 'application/octet-stream';
  }

  // Opens the document in a new tab rather than an <iframe> — framing a
  // blob: URL requires 'blob:' in the CSP frame-src directive, which is one
  // more thing to keep in sync across environments; a new-tab navigation
  // isn't subject to frame-src at all, so it works everywhere without that.
  viewDocument(doc: OnboardingDocument | null): void {
    if (!doc) return;

    // filePath (our own protected storage) must win over externalLink when
    // both are set — some records store the SAME internal /uploads path in
    // externalLink too, which would otherwise bypass authentication entirely.
    if (!doc.filePath || !doc._id) {
      if (doc.externalLink) window.open(doc.externalLink, '_blank');
      return;
    }

    // Open the tab synchronously (inside the click handler) so popup
    // blockers don't treat it as an unrequested popup once the async blob
    // fetch below resolves.
    const win = window.open('', '_blank');

    // The file lives under the protected /uploads path (or behind the
    // authenticated download route) — a raw <a href> can't send the
    // Authorization header, so fetch it via HttpClient and open as a blob.
    this.onboardingHubService.downloadDocumentBlob(this.userId, doc._id).subscribe({
      next: (blob) => {
        const typed = new Blob([blob], { type: this.guessMimeType(doc.originalFileName || '') });
        const url = URL.createObjectURL(typed);
        if (win && !win.closed) win.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: (err) => {
        if (win && !win.closed) win.close();
        this.error = err.error?.message || 'Failed to load document';
      }
    });
  }

  downloadDocument(doc: OnboardingDocument | null): void {
    if (!doc) return;

    if (!doc.filePath || !doc._id) {
      if (doc.externalLink) window.open(doc.externalLink, '_blank');
      return;
    }

    this.onboardingHubService.downloadDocumentBlob(this.userId, doc._id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(new Blob([blob], { type: this.guessMimeType(doc.originalFileName || '') }));
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.originalFileName || 'document';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to download document';
      }
    });
  }

  openActionModal(documentId: string, label: string, currentStatus: string, currentComment = ''): void {
    this.selectedDocumentId = documentId;
    this.selectedDocumentLabel = label;
    this.actionStatus = (currentStatus as any) || 'pending';
    this.actionComment = currentComment || '';
    this.showActionModal = true;
  }

  closeActionModal(): void {
    this.showActionModal = false;
    this.selectedDocumentId = '';
    this.actionStatus = 'pending';
    this.actionComment = '';
    this.actionLoading = false;
  }

  submitAction(): void {
    this.actionLoading = true;
    this.error = '';
    this.success = '';

    this.onboardingHubService.updateAdminDocumentStatus(
      this.selectedDocumentId,
      this.actionStatus,
      this.actionComment
    ).subscribe({
      next: () => {
        this.success = `${this.selectedDocumentLabel} status updated successfully`;
        this.actionLoading = false;
        this.closeActionModal();
        this.loadDetail();
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to update status';
        this.actionLoading = false;
      }
    });
  }

  getCompletedSteps(): number {
    if (!this.detail?.cards) return 0;
    return this.detail.cards.filter(c => c.docType.required && this.hasFile(c.document)).length;
  }

  getRequiredCount(): number {
    if (!this.detail?.cards) return 0;
    return this.detail.cards.filter(c => c.docType.required).length;
  }

  getApprovedSteps(): number {
    if (!this.detail?.cards) return 0;
    return this.detail.cards.filter(c => c.docType.required && c.document?.status === 'approved').length;
  }

  formatDate(date: any): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', { timeZone: getAppTimezone(), 
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return 'N/A';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  viewBankInfo(documentId: string): void {
    if (this.bankInfoDocId === documentId) {
      this.bankInfoDocId = '';
      this.bankInfo = null;
      return;
    }
    this.bankInfoLoading = true;
    this.bankInfoDocId = documentId;
    this.bankInfo = null;

    this.onboardingHubService.getBankInfo(documentId).subscribe({
      next: (info) => {
        this.bankInfo = info;
        this.bankInfoLoading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to load banking information';
        this.bankInfoLoading = false;
        this.bankInfoDocId = '';
      }
    });
  }

  // Admin upload on behalf of agent
  triggerUpload(docTypeId: string): void {
    this.uploadingDocTypeId = docTypeId;
    this.adminFileInput.nativeElement.value = '';
    this.adminFileInput.nativeElement.click();
  }

  onAdminFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || !this.uploadingDocTypeId) return;

    const file = input.files[0];
    this.uploadLoading = true;
    this.error = '';
    this.success = '';

    const formData = new FormData();
    formData.append('docFile', file);
    formData.append('docTypeId', this.uploadingDocTypeId);
    formData.append('agentId', this.userId);

    this.onboardingHubService.uploadDocument(formData).subscribe({
      next: () => {
        this.success = 'Document uploaded successfully on behalf of agent';
        this.uploadLoading = false;
        this.uploadingDocTypeId = '';
        this.loadDetail();
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to upload document';
        this.uploadLoading = false;
        this.uploadingDocTypeId = '';
      }
    });
  }

  /** Documents grouped by what the reviewer should do about them, most urgent first. */
  get groups(): { key: string; title: string; hint: string; icon: string; cards: any[] }[] {
    const cards = this.detail?.cards || [];
    const st = (c: any) => c.document ? (c.document.status || 'pending') : 'none';
    const defs = [
      { key: 'review', title: 'Needs your review', hint: 'Uploaded and waiting for a decision', icon: 'bi-hourglass-split', test: (c: any) => st(c) === 'pending' },
      { key: 'attention', title: 'Rejected or resubmit', hint: 'Waiting on the agent to fix these', icon: 'bi-exclamation-triangle', test: (c: any) => st(c) === 'rejected' || st(c) === 'missing' },
      { key: 'none', title: 'Not uploaded', hint: 'No file yet. You can upload on the agent\'s behalf', icon: 'bi-file-earmark-x', test: (c: any) => st(c) === 'none' },
      { key: 'approved', title: 'Approved', hint: 'Done', icon: 'bi-check-circle', test: (c: any) => st(c) === 'approved' }
    ];
    return defs.map(d => ({ key: d.key, title: d.title, hint: d.hint, icon: d.icon, cards: cards.filter(d.test) })).filter(g => g.cards.length);
  }

  get reviewCount(): number {
    return (this.detail?.cards || []).filter(c => c.document && (c.document.status || 'pending') === 'pending').length;
  }

  get progressPct(): number {
    const r = this.getRequiredCount();
    return r ? Math.round((this.getApprovedSteps() / r) * 100) : 0;
  }

  goBack(): void {
    this.router.navigate(['/admin/onboarding']);
  }
}
