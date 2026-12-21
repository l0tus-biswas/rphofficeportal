import { ToastService, ConfirmService } from '../../../../ui/feedback.service';
import { getAppTimezone } from '../../../../services/timezone.service';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { OnboardingHubService, AdminOnboardingOverviewRow } from '../../../../services/onboarding-hub.service';
import { DtColumn } from '../../../../ui/data-table/data-table.component';
import { ApaEditService, AdminApaEditRequestRow } from '../../../../services/apa-edit.service';

@Component({
  selector: 'app-admin-onboarding-list',
  templateUrl: './admin-onboarding-list.component.html',
  styleUrls: ['./admin-onboarding-list.component.css']
})
export class AdminOnboardingListComponent implements OnInit {
  private toastSvc = inject(ToastService);
  private confirmSvc = inject(ConfirmService);
  onboardings: AdminOnboardingOverviewRow[] = [];
  loading = true;
  error = '';
  
  // Expose Math to template
  Math = Math;
  
  // Pagination
  currentPage = 1;
  pageSize = 20;
  totalItems = 0;
  totalPages = 0;
  
  // Filters
  statusFilter = '';
  searchQuery = '';
  
  // Stats
  stats = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    missing: 0,
    notStarted: 0
  };

  statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'not-started', label: 'Not Started' },
    { value: 'pending', label: 'Pending Review' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'missing', label: 'Missing Documents' }
  ];

  // APA edit requests tab
  activeTab: 'documents' | 'edit-requests' = 'documents';
  editRequests: AdminApaEditRequestRow[] = [];
  editCounts: Record<string, number> = {};
  editStatusFilter = 'pending';
  editLoading = false;
  editError = '';
  editSuccess = '';
  actionAppId = '';
  expandedAppId = '';

  // Deny modal
  denyTarget: AdminApaEditRequestRow | null = null;
  denyNote = '';

  constructor(
    private onboardingHubService: OnboardingHubService,
    private apaEditService: ApaEditService,
    private route: ActivatedRoute,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.loadOnboardings();
    this.loadEditRequests();
    if (this.route.snapshot.queryParamMap.get('tab') === 'edit-requests') {
      this.activeTab = 'edit-requests';
    }
  }

  setTab(tab: 'documents' | 'edit-requests'): void {
    this.activeTab = tab;
    this.router.navigate([], { queryParams: { tab: tab === 'edit-requests' ? tab : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  loadEditRequests(): void {
    this.editLoading = true;
    this.editError = '';
    this.apaEditService.listEditRequests(this.editStatusFilter).subscribe({
      next: (res) => {
        this.editRequests = res.requests || [];
        this.editCounts = res.counts || {};
        this.editLoading = false;
      },
      error: (err) => {
        this.editError = err.error?.message || 'Failed to load edit requests';
        this.editLoading = false;
      }
    });
  }

  onEditFilterChange(status: string): void {
    this.editStatusFilter = status;
    this.loadEditRequests();
  }

  approveEdit(row: AdminApaEditRequestRow): void {
    this.runEditAction(row, this.apaEditService.approve(row.applicationId), `Edit access granted to ${row.agent.name}`);
  }

  async lockEdit(row: AdminApaEditRequestRow): Promise<void> {
    if (!(await this.confirmSvc.ask(`Lock ${row.agent.name}'s application? They will no longer be able to edit it.`))) return;
    this.runEditAction(row, this.apaEditService.lock(row.applicationId), `${row.agent.name}'s application locked`);
  }

  openDeny(row: AdminApaEditRequestRow): void {
    this.denyTarget = row;
    this.denyNote = '';
  }

  closeDeny(): void {
    this.denyTarget = null;
    this.denyNote = '';
  }

  confirmDeny(): void {
    if (!this.denyTarget) return;
    const row = this.denyTarget;
    this.runEditAction(row, this.apaEditService.deny(row.applicationId, this.denyNote), `Edit request from ${row.agent.name} denied`);
    this.closeDeny();
  }

  private runEditAction(row: AdminApaEditRequestRow, call: any, successMsg: string): void {
    this.actionAppId = row.applicationId;
    this.editError = '';
    this.editSuccess = '';
    call.subscribe({
      next: () => {
        this.editSuccess = successMsg;
        this.actionAppId = '';
        this.loadEditRequests();
      },
      error: (err: any) => {
        this.editError = err.error?.message || 'Action failed';
        this.actionAppId = '';
      }
    });
  }

  toggleHistory(appId: string): void {
    this.expandedAppId = this.expandedAppId === appId ? '' : appId;
  }

  getEditBadgeClass(status: string): string {
    switch (status) {
      case 'pending': return 'chip chip-warning';
      case 'approved': return 'chip chip-success';
      case 'denied': return 'chip chip-danger';
      case 'locked': return 'chip';
      default: return 'chip';
    }
  }

  get pendingEditCount(): number {
    return this.editCounts['pending'] || 0;
  }

  loadOnboardings(): void {
    this.loading = true;
    this.error = '';
    // Load every agent once; filtering, search and paging happen client-side so the tiles show true totals.
    this.onboardingHubService.getAdminOverview(1, 2000).subscribe({
      next: (response) => {
        const order: Record<string, number> = { pending: 0, missing: 1, rejected: 2, 'not-started': 3, approved: 4 };
        this.onboardings = (response.rows || []).map((r: any) => ({ ...r, agentKey: r.agent?._id })).sort((a: AdminOnboardingOverviewRow, b: AdminOnboardingOverviewRow) =>
          (order[a.status] ?? 9) - (order[b.status] ?? 9) ||
          new Date(b.lastUploadedAt || 0).getTime() - new Date(a.lastUploadedAt || 0).getTime());
        this.totalItems = this.onboardings.length;
        this.loading = false;
        this.calculateStats();
        if (!this.filterTouched) { this.statusFilter = this.stats.pending > 0 ? 'pending' : ''; }
        this.applyFilter();
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to load onboardings';
        this.loading = false;
      }
    });
  }

  filterTouched = false;
  filtered: AdminOnboardingOverviewRow[] = [];

  columns: DtColumn[] = [
    { key: 'agent', label: 'Agent', locked: true, value: (r: any) => `${r.agent?.name || ''} ${r.agent?.email || ''}`.trim() },
    { key: 'status', label: 'Status', value: (r: any) => r.status },
    { key: 'progress', label: 'Required docs', type: 'number', value: (r: any) => r.totalRequired ? r.uploadedRequired / r.totalRequired : 0 },
    { key: 'lastUploadedAt', label: 'Last upload', type: 'date' },
    { key: 'approved', label: 'Approved', value: (r: any) => `${r.approvedRequired}/${r.totalRequired}` }
  ];

  editColumns: DtColumn[] = [
    { key: 'agent', label: 'Agent', locked: true, value: (r: any) => `${r.agent?.name || ''} ${r.agent?.email || ''}`.trim() },
    { key: 'reason', label: 'Reason', value: (r: any) => r.editRequest?.reason || '' },
    { key: 'status', label: 'Status', value: (r: any) => r.editRequest?.status },
    { key: 'requestedAt', label: 'Requested', type: 'date', value: (r: any) => r.editRequest?.requestedAt }
  ];

  historyRow: AdminApaEditRequestRow | null = null;

  setStatus(value: string): void {
    this.filterTouched = true;
    this.statusFilter = this.statusFilter === value ? '' : value;
    this.applyFilter();
  }

  applyFilter(): void {
    this.filtered = this.statusFilter ? this.onboardings.filter(o => o.status === this.statusFilter) : this.onboardings;
  }

  calculateStats(): void {
    this.stats.total = this.onboardings.length;
    this.stats.pending = this.onboardings.filter(o => o.status === 'pending').length;
    this.stats.approved = this.onboardings.filter(o => o.status === 'approved').length;
    this.stats.rejected = this.onboardings.filter(o => o.status === 'rejected').length;
    this.stats.missing = this.onboardings.filter(o => o.status === 'missing').length;
    this.stats.notStarted = this.onboardings.filter(o => o.status === 'not-started').length;
  }

  initials(name?: string): string {
    return (name || '?').split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();
  }

  progressPct(o: AdminOnboardingOverviewRow): number {
    return o.totalRequired > 0 ? Math.round((o.uploadedRequired / o.totalRequired) * 100) : 0;
  }

  viewDetails(userId?: string): void {
    if (!userId) return;
    this.router.navigate(['/admin/onboarding', userId]);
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

  getCompletedSteps(onboarding: AdminOnboardingOverviewRow): number {
    return onboarding.uploadedRequired || 0;
  }

  getTotalRequired(onboarding: AdminOnboardingOverviewRow): number {
    return onboarding.totalRequired || 0;
  }

  formatDate(date: any): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', { timeZone: getAppTimezone(), 
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getPaginationRange(): number[] {
    const range: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(this.totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      range.push(i);
    }
    
    return range;
  }

  async deleteOnboarding(userId?: string, userName = 'this user'): Promise<void> {
    if (!userId) return;
    this.toastSvc.error(`Delete action is not available in this list for onboarding-hub records. Open ${userName}'s detail page for document-level management.`);
  }
}
