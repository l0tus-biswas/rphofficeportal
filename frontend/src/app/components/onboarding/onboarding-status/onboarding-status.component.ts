import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { ApaEditService } from '../../../services/apa-edit.service';

@Component({
  selector: 'app-onboarding-status',
  templateUrl: './onboarding-status.component.html',
  styleUrls: ['./onboarding-status.component.css']
})
export class OnboardingStatusComponent implements OnInit, OnDestroy {
  tab: 'overview' | 'details' | 'background' = 'overview';
  application: any = null;
  loading: boolean = false;
  error: string = '';
  fetchingDocument: boolean = false;

  // The signed PDF lives under the protected /uploads path, which requires an
  // Authorization header — <a href>/<object data> can't send one, so it's
  // fetched via HttpClient (auth interceptor attaches the header) and kept
  // here as a blob: URL for the inline viewer/download/view-in-tab actions.
  documentBlobUrl: string | null = null;

  // Request-to-edit state
  showRequestForm = false;
  requestReason = '';
  requestLoading = false;
  requestError = '';
  requestSuccess = '';

  constructor(private http: HttpClient, private apaEditService: ApaEditService) {}

  ngOnInit(): void {
    this.loadApplication();
  }

  /** Application lifecycle shown as a stepper: done / current / blocked / todo. */
  get journeySteps(): { label: string; state: 'done' | 'current' | 'blocked' | 'todo' }[] {
    const status = this.application?.status;
    const labels = ['Application', 'Payment', 'Signature', 'Admin review', 'Active'];
    // index of the step the applicant is currently on
    const idxMap: { [k: string]: number } = {
      pending_payment: 1, pending_signature: 2, pending_resignature: 2, pending_review: 3, rejected: 3, active: 5
    };
    const cur = idxMap[status] ?? 5;
    return labels.map((label, i) => {
      let state: 'done' | 'current' | 'blocked' | 'todo' = i < cur ? 'done' : i === cur ? 'current' : 'todo';
      if (i === cur && status === 'rejected') state = 'blocked';
      return { label, state };
    });
  }

  /** The single most important thing the applicant should do right now. */
  get nextAction(): { kicker: string; title: string; text: string; icon: string; tone: string; cta: string; link: string } {
    switch (this.application?.status) {
      case 'pending_payment':
        return { kicker: 'Next step', title: 'Complete your payment', text: 'Pay the one-time fee to move your application on to signing.', icon: 'bi-credit-card', tone: 'gold', cta: 'Go to payment', link: '/apa-payment' };
      case 'pending_signature':
        return { kicker: 'Next step', title: 'Sign your APA agreement', text: 'A signature request was emailed to you from Zoho Sign. Open it and sign to continue.', icon: 'bi-pen', tone: 'gold', cta: 'Open signing page', link: '/sign-apa' };
      case 'pending_resignature':
        return { kicker: 'Action needed', title: 'Sign your updated agreement', text: `Your updated application (version ${this.application.currentVersion}) needs your signature. Check your email from Zoho Sign.`, icon: 'bi-pen-fill', tone: 'gold', cta: 'Resend signature request', link: '/onboarding/edit' };
      case 'pending_review':
        return { kicker: 'In progress', title: 'Waiting for admin approval', text: 'Thanks for signing. An admin is reviewing your application. Meanwhile, upload any required documents.', icon: 'bi-hourglass-split', tone: 'info', cta: '', link: '' };
      case 'rejected':
        return { kicker: 'Blocked', title: 'Your application needs changes', text: `Reason: ${this.application.rejectionReason || 'not provided'}. Correct your details, sign the updated agreement and resubmit.`, icon: 'bi-x-octagon', tone: 'danger', cta: 'Edit and resubmit', link: '/onboarding/edit' };
      case 'active':
        return { kicker: 'All set', title: 'Your application is approved', text: 'Finish uploading your onboarding documents so we can complete your appointment.', icon: 'bi-patch-check', tone: 'success', cta: 'Upload documents', link: '/onboarding-hub' };
      default:
        return { kicker: 'Status', title: 'Application in progress', text: 'Review your submitted details below.', icon: 'bi-file-earmark-text', tone: 'info', cta: '', link: '' };
    }
  }

  get editStatus(): string {
    return this.application?.editRequest?.status || 'none';
  }

  submitEditRequest(): void {
    const reason = this.requestReason.trim();
    if (reason.length < 5) {
      this.requestError = 'Please describe what needs to be corrected (at least 5 characters).';
      return;
    }
    this.requestLoading = true;
    this.requestError = '';
    this.apaEditService.requestEdit(reason).subscribe({
      next: (res: any) => {
        this.requestLoading = false;
        this.showRequestForm = false;
        this.requestReason = '';
        this.requestSuccess = 'Your edit request was sent to an admin. You will be notified once it is reviewed.';
        this.application.editRequest = res.editRequest;
      },
      error: (err: any) => {
        this.requestLoading = false;
        this.requestError = err.error?.message || 'Failed to send edit request';
      }
    });
  }

  ngOnDestroy(): void {
    if (this.documentBlobUrl) window.URL.revokeObjectURL(this.documentBlobUrl);
  }

  loadApplication(): void {
    this.loading = true;
    this.error = '';

    this.http.get(`${environment.apiUrl}/user/apa-application`).subscribe({
      next: (response: any) => {
        this.application = response.application;
        this.loading = false;

        // Auto-fetch signed document if status is completed but URL is missing
        if (this.application?.docusign?.status === 'completed' && !this.application?.docusign?.documentUrl) {
          this.fetchSignedDocument();
        } else if (this.application?.docusign?.documentUrl) {
          this.loadDocumentBlob(this.application.docusign.documentUrl);
        }
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to load application';
        this.loading = false;
      }
    });
  }

  fetchSignedDocument(): void {
    this.fetchingDocument = true;

    this.http.post(`${environment.apiUrl}/user/apa-application/fetch-signed-document`, {}).subscribe({
      next: (response: any) => {
        if (response.documentUrl) {
          this.application.docusign.documentUrl = response.documentUrl;
          this.loadDocumentBlob(response.documentUrl);
        }
        this.fetchingDocument = false;
      },
      error: (error) => {
        this.fetchingDocument = false;
      }
    });
  }

  private loadDocumentBlob(documentUrl: string): void {
    this.http.get(documentUrl, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        if (this.documentBlobUrl) window.URL.revokeObjectURL(this.documentBlobUrl);
        this.documentBlobUrl = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      },
      error: () => { /* viewer stays disabled */ }
    });
  }

  downloadSignedDocument(): void {
    if (!this.documentBlobUrl) return;
    const a = document.createElement('a');
    a.href = this.documentBlobUrl;
    a.download = 'Signed_APA_Agreement.pdf';
    a.click();
  }

  viewSignedDocument(): void {
    if (!this.documentBlobUrl) return;
    window.open(this.documentBlobUrl, '_blank');
  }
}
