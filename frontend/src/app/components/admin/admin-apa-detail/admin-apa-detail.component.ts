import { ToastService, ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApaService } from '../../../services/apa.service';

@Component({
  selector: 'app-admin-apa-detail',
  templateUrl: './admin-apa-detail.component.html',
  styleUrls: ['./admin-apa-detail.component.css']
})
export class AdminApaDetailComponent implements OnInit {
  private toastSvc = inject(ToastService);
  private confirmSvc = inject(ConfirmService);
  application: any = null;
  loading = false;
  error = '';
  successMessage = '';
  
  showRejectModal = false;
  rejectionReason = '';
  adminNotes = '';
  tab: 'applicant' | 'background' | 'agreement' | 'versions' = 'applicant';

  readonly complianceQs = [
    { key: 'previouslyContractedOther', label: 'Previously contracted or employed with another insurance, broker-dealer, investment adviser or financial services company?' },
    { key: 'felonyConviction', label: 'Ever convicted of a felony?' },
    { key: 'misdemeanorFraud', label: 'Convicted of a misdemeanor involving fraud, dishonesty, theft, breach of fiduciary duty, or any crime involving money or securities?' },
    { key: 'civilAction', label: 'Defendant in a civil action, or subject of an administrative or regulatory action (SEC, FINRA, SIPC, state agency)?' },
    { key: 'licenseDenied', label: 'Ever had a professional or business license denied, suspended or revoked?' },
    { key: 'bondIssues', label: 'Has a bonding company ever denied, paid out on or revoked a surety bond for you?' }
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apaService: ApaService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    if (id) {
      this.loadApplication(id);
    }
  }

  loadApplication(id: string): void {
    this.loading = true;
    this.error = '';
    
    this.apaService.getApplication(id).subscribe({
      next: (response) => {
        this.loading = false;
        this.application = response.application;
        this.adminNotes = this.application.adminNotes || '';
      },
      error: (error) => {
        this.loading = false;
        this.error = error.error?.message || 'Failed to load application';
      }
    });
  }

  async approveApplication(): Promise<void> {
    if (!(await this.confirmSvc.ask('Are you sure you want to approve this application?'))) {
      return;
    }
    
    this.loading = true;
    this.apaService.approveApplication(this.application._id, this.adminNotes).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Application approved successfully';
        this.loadApplication(this.application._id);
      },
      error: (error) => {
        this.loading = false;
        this.error = error.error?.message || 'Failed to approve application';
      }
    });
  }

  viewSignedDocument(): void {
    const documentUrl = this.application?.docusign?.documentUrl;
    if (!documentUrl) return;

    const win = window.open('', '_blank');
    this.apaService.downloadSignedDocument(documentUrl).subscribe({
      next: (blob) => {
        const typed = new Blob([blob], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(typed);
        if (win && !win.closed) win.location.href = url;
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      },
      error: () => {
        if (win && !win.closed) win.close();
        this.error = 'Failed to open signed document';
      }
    });
  }

  openRejectModal(): void {
    this.showRejectModal = true;
    this.rejectionReason = '';
  }

  closeRejectModal(): void {
    this.showRejectModal = false;
  }

  async confirmReject(): Promise<void> {
    if (!this.rejectionReason.trim()) {
      this.toastSvc.warning('Please provide a rejection reason');
      return;
    }
    
    this.loading = true;
    this.apaService.rejectApplication(this.application._id, this.rejectionReason, this.adminNotes).subscribe({
      next: () => {
        this.loading = false;
        this.closeRejectModal();
        this.successMessage = 'Application rejected';
        this.loadApplication(this.application._id);
      },
      error: (error) => {
        this.loading = false;
        this.error = error.error?.message || 'Failed to reject application';
      }
    });
  }

  saveNotes(): void {
    this.apaService.updateNotes(this.application._id, this.adminNotes).subscribe({
      next: () => {
        this.successMessage = 'Notes saved successfully';
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to save notes';
      }
    });
  }

  async resendSignatureRequest(): Promise<void> {
    if (!(await this.confirmSvc.ask('Resend the signature request to the applicant? This will send a new email with signing instructions.'))) {
      return;
    }

    this.loading = true;
    this.error = '';
    this.successMessage = '';

    this.apaService.resendSignatureRequest(this.application._id).subscribe({
      next: (response) => {
        this.loading = false;
        this.successMessage = 'Signature request resent successfully! Applicant will receive an email with signing instructions.';
        setTimeout(() => this.successMessage = '', 5000);
        this.loadApplication(this.application._id);
      },
      error: (error) => {
        this.loading = false;
        this.error = error.error?.message || 'Failed to resend the signature request';
      }
    });
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = {
      'pending_signature': 'chip-warning',
      'pending_payment': 'chip-info',
      'pending_resignature': 'chip-warning',
      'pending_review': 'chip-info',
      'active': 'chip-success',
      'rejected': 'chip-danger'
    };
    return classes[status] || '';
  }

  get flagCount(): number {
    const a = this.application; if (!a) return 0;
    const c = a.complianceQuestions || {};
    const f = a.financialBackground || {};
    return this.complianceQs.filter(q => c[q.key]?.answer).length
      + (f.unsatisfiedJudgments ? 1 : 0) + (f.unsatisfiedLiens ? 1 : 0) + (f.bankruptcy?.filed ? 1 : 0);
  }

  get initials(): string {
    const p = this.application?.personalInfo || {};
    return ((p.legalFirstName || '?').charAt(0) + (p.legalLastName || '').charAt(0)).toUpperCase();
  }

  get isPaid(): boolean {
    const p = this.application?.payment || {};
    return !!(p.onboardingFeePaid || p.paymentStatus === 'completed' || p.onboardingFeeWaived);
  }

  get statusLabel(): string {
    const l: any = { pending_signature: 'Pending signature', pending_payment: 'Pending payment', completed: 'Awaiting review',
      pending_resignature: 'Awaiting re-signature', pending_review: 'Re-signed, awaiting review', active: 'Active', rejected: 'Rejected' };
    return l[this.application?.status] || this.application?.status || '';
  }

  /** History of the application assembled from its timestamps, newest first. */
  get timeline(): { label: string; date: any; icon: string; tone: string; note?: string }[] {
    const a = this.application; if (!a) return [];
    const items: any[] = [];
    if (a.submittedAt) items.push({ label: 'Application submitted', date: a.submittedAt, icon: 'bi-send', tone: '' });
    if (a.docusign?.sentDate) items.push({ label: 'Signature request sent', date: a.docusign.sentDate, icon: 'bi-envelope-paper', tone: '' });
    if (a.docusign?.signedDate) items.push({ label: 'Agreement signed', date: a.docusign.signedDate, icon: 'bi-pen', tone: 'ok' });
    const paid = a.payment?.paidAt || a.payment?.paymentDate;
    if (paid) items.push({ label: 'Setup fee paid', date: paid, icon: 'bi-credit-card', tone: 'ok' });
    if (a.reviewedAt) items.push({ label: a.status === 'rejected' ? 'Rejected by admin' : 'Reviewed by admin', date: a.reviewedAt, icon: a.status === 'rejected' ? 'bi-x-circle' : 'bi-eye', tone: a.status === 'rejected' ? 'bad' : '', note: a.status === 'rejected' ? a.rejectionReason : '' });
    if (a.completedAt) items.push({ label: 'Application completed', date: a.completedAt, icon: 'bi-check-circle', tone: 'ok' });
    return items.sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime());
  }

  goBack(): void {
    this.router.navigate(['/admin/apa-applications']);
  }
}
