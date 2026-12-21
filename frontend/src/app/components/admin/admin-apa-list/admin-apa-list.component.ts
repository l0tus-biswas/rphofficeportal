import { ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ApaService } from '../../../services/apa.service';
import { DtColumn, DtQuery } from '../../../ui/data-table/data-table.component';

@Component({
  selector: 'app-admin-apa-list',
  templateUrl: './admin-apa-list.component.html',
  styleUrls: ['./admin-apa-list.component.css']
})
export class AdminApaListComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  applications: any[] = [];
  loading = false;
  error = '';
  
  // Filters
  statusFilter = 'all';
  searchQuery = '';
  currentPage = 1;
  totalPages = 1;
  total = 0;
  
  // Stats
  statusCounts: any = {};

  // Auto-approve setting (§23.3)
  autoApprove = false;
  autoApproveLoading = false;

  // APA Template Management
  templateInfo: any = null;
  templateLoading = false;
  templateUploading = false;
  templateFile: File | null = null;
  uploadMode: string = 'replace';
  templateError = '';
  templateSuccess = '';
  showTemplateSection = false;

  constructor(
    private apaService: ApaService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // The data table requests the first page itself (with the user's saved page size).
    this.loadAutoApproveSetting();
    this.loadTemplateInfo();
  }

  loadAutoApproveSetting(): void {
    this.apaService.getAutoApproveSetting().subscribe({
      next: (res) => { this.autoApprove = res.autoApprove || false; },
      error: () => {} // silently ignore if setting doesn't exist
    });
  }

  toggleAutoApprove(): void {
    this.autoApproveLoading = true;
    this.apaService.setAutoApproveSetting(!this.autoApprove).subscribe({
      next: (res) => {
        this.autoApprove = res.autoApprove;
        this.autoApproveLoading = false;
      },
      error: () => {
        this.autoApproveLoading = false;
      }
    });
  }

  loadApplications(): void {
    this.loading = true;
    this.error = '';
    const stage = this.stages.find(s => s.key === this.statusFilter);
    this.apaService.getApplications({
      page: this.page + 1, limit: this.pageSize, search: this.search,
      status: stage ? stage.statuses.join(',') : 'all',
      sort: this.sortField, dir: this.sortDir
    } as any).subscribe({
      next: (response) => {
        this.loading = false;
        this.applications = response.applications || [];
        this.total = response.pagination?.total ?? this.applications.length;
        this.statusCounts = response.statusCounts || {};
      },
      error: (error) => {
        this.loading = false;
        this.error = error.error?.message || 'Failed to load applications';
      }
    });
  }

  /** Pipeline stages shown as KPI tiles; each maps to one or more statuses. */
  stages: { key: string; label: string; hint: string; statuses: string[]; tone: string }[] = [
    { key: 'review', label: 'Needs review', hint: 'Signed and paid, waiting on you', statuses: ['completed', 'pending_review'], tone: 'attention' },
    { key: 'pending_signature', label: 'Pending signature', hint: 'Waiting on the applicant', statuses: ['pending_signature'], tone: '' },
    { key: 'pending_payment', label: 'Pending payment', hint: 'Signed, not yet paid', statuses: ['pending_payment'], tone: '' },
    { key: 'pending_resignature', label: 'Re-signature', hint: 'Sent back for changes', statuses: ['pending_resignature'], tone: '' },
    { key: 'active', label: 'Active', hint: 'Approved agents', statuses: ['active'], tone: '' },
    { key: 'rejected', label: 'Rejected', hint: 'Declined applications', statuses: ['rejected'], tone: '' }
  ];
  settingsOpen = false;

  columns: DtColumn[] = [
    { key: 'applicant', label: 'Applicant', locked: true, sortField: 'personalInfo.legalLastName', value: (a: any) => `${a.personalInfo?.legalFirstName || ''} ${a.personalInfo?.legalLastName || ''} ${a.personalInfo?.email || ''}`.trim() },
    { key: 'recruiter', label: 'Recruiter', sortField: 'recruitingInfo.recruiterFullName', value: (a: any) => a.recruitingInfo?.recruiterFullName || '' },
    { key: 'status', label: 'Status', sortField: 'status', value: (a: any) => this.getStatusLabel(a.status) },
    { key: 'submittedAt', label: 'Submitted', type: 'date', sortField: 'submittedAt' }
  ];

  stageCount(stage: { statuses: string[] }): number {
    return stage.statuses.reduce((n, s) => n + (this.statusCounts[s] || 0), 0);
  }

  toggleStage(key: string): void {
    this.statusFilter = this.statusFilter === key ? 'all' : key;
    this.applyFilters();
  }

  // Server-side paging state (driven by the data table)
  page = 0;
  pageSize = 10;
  search = '';
  sortField = '';
  sortDir: 'asc' | 'desc' = 'desc';

  onTableQuery(q: DtQuery): void {
    this.page = q.page; this.pageSize = q.pageSize; this.search = q.query;
    this.sortField = q.sortField; this.sortDir = q.sortDir;
    this.loadApplications();
  }

  /** Stage tiles filter on the server and jump back to page 1. */
  applyFilters(): void {
    this.page = 0;
    this.loadApplications();
  }

  initials(app: any): string {
    const p = app.personalInfo || {};
    return ((p.legalFirstName || '?').charAt(0) + (p.legalLastName || '').charAt(0)).toUpperCase();
  }

  viewApplication(id: string): void {
    this.router.navigate(['/admin/apa-applications', id]);
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = {
      'pending_signature': 'chip-warning',
      'pending_payment': 'chip-info',
      'completed': 'chip-info',
      'pending_resignature': 'chip-warning',
      'pending_review': 'chip-info',
      'active': 'chip-success',
      'rejected': 'chip-danger'
    };
    return classes[status] || '';
  }

  getStatusLabel(status: string): string {
    const labels: any = {
      'pending_signature': 'Pending Signature',
      'pending_payment': 'Pending Payment',
      'completed': 'Awaiting Review',
      'pending_resignature': 'Awaiting Re-signature',
      'pending_review': 'Re-signed, Awaiting Review',
      'active': 'Active',
      'rejected': 'Rejected'
    };
    return labels[status] || status;
  }

  // --- APA Template Management ---

  loadTemplateInfo(): void {
    this.templateLoading = true;
    this.apaService.getTemplateInfo().subscribe({
      next: (res) => {
        this.templateInfo = res;
        this.templateLoading = false;
      },
      error: () => {
        this.templateLoading = false;
      }
    });
  }

  onTemplateFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.templateError = '';
    this.templateSuccess = '';
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      if (file.type !== 'application/pdf') {
        this.templateError = 'Only PDF files are allowed.';
        this.templateFile = null;
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        this.templateError = 'File must be under 20MB.';
        this.templateFile = null;
        return;
      }
      this.templateFile = file;
    }
  }

  uploadTemplate(): void {
    if (!this.templateFile) return;
    this.templateUploading = true;
    this.templateError = '';
    this.templateSuccess = '';

    this.apaService.uploadTemplate(this.templateFile, this.uploadMode).subscribe({
      next: (res) => {
        this.templateSuccess = res.message || 'Template updated successfully.';
        this.templateUploading = false;
        this.templateFile = null;
        this.loadTemplateInfo();
      },
      error: (err) => {
        this.templateError = err.error?.message || 'Failed to upload template.';
        this.templateUploading = false;
      }
    });
  }

  async revertTemplate(): Promise<void> {
    if (!(await this.confirmSvc.ask('Revert to the original default APA template? This will undo any custom template.'))) return;
    this.templateUploading = true;
    this.apaService.revertTemplate().subscribe({
      next: (res) => {
        this.templateSuccess = res.message || 'Reverted to default template.';
        this.templateUploading = false;
        this.loadTemplateInfo();
      },
      error: (err) => {
        this.templateError = err.error?.message || 'Failed to revert template.';
        this.templateUploading = false;
      }
    });
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
