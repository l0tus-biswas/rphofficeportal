import { ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { ProductionService, IncomePaidEntry, ProductionSubmission } from '../../../services/production.service';

@Component({
  selector: 'app-income-paid-approvals',
  templateUrl: './income-paid-approvals.component.html',
  styleUrls: ['./income-paid-approvals.component.css', '../admin-shared.css']
})
export class IncomePaidApprovalsComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  error = '';
  success = '';

  entries: IncomePaidEntry[] = [];
  loading = false;
  statusFilter = 'pending';
  statusTabs = [
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: '', label: 'All' }
  ];
  fromDateFilter = '';
  toDateFilter = '';

  selectedEntry: IncomePaidEntry | null = null;

  constructor(private productionService: ProductionService) {}

  columns: DtColumn[] = [
    { key: 'agent', label: 'Agent', locked: true, value: (e: any) => e.agent?.name || '' },
    { key: 'policy', label: 'Client / policy', value: (e: any) => { const s = this.getEntrySubmission(e); return s ? `${s.clientName} ${s.productSold} ${s.carrier?.name || ''}` : ''; } },
    { key: 'datePaidByCarrier', label: 'Paid by carrier', type: 'date' },
    { key: 'amount', label: 'Amount', type: 'currency', align: 'end' },
    { key: 'notes', label: 'Notes', value: (e: any) => e.notes || '' },
    { key: 'status', label: 'Status' }
  ];

  stats = { pending: 0, approved: 0, rejected: 0, pendingAmount: 0, approvedAmount: 0 };

  ngOnInit(): void {
    this.loadEntries();
    this.loadStats();
  }

  loadStats(): void {
    this.productionService.getIncomePaidAdmin({}).subscribe({
      next: (res) => {
        const all = res.entries || [];
        const sum = (st: string) => all.filter(e => e.status === st).reduce((a, e) => a + (e.amount || 0), 0);
        this.stats = {
          pending: all.filter(e => e.status === 'pending').length,
          approved: all.filter(e => e.status === 'approved').length,
          rejected: all.filter(e => e.status === 'rejected').length,
          pendingAmount: sum('pending'), approvedAmount: sum('approved')
        };
      },
      error: () => { /* stats are optional */ }
    });
  }

  setStatus(v: string): void { this.statusFilter = v; this.onFilterChange(); }

  async bulkApprove(rows: any[], clear: () => void): Promise<void> {
    const pending = rows.filter(r => r.status === 'pending');
    if (!pending.length) return;
    if (!(await this.confirmSvc.ask(`Approve ${pending.length} income-paid entr${pending.length === 1 ? 'y' : 'ies'}?`))) return;
    forkJoin(pending.map(r => this.productionService.approveIncomePaid(r._id))).subscribe({
      next: () => { this.success = `${pending.length} entries approved.`; clear(); this.loadEntries(); this.loadStats(); setTimeout(() => this.success = '', 3000); },
      error: (err) => { this.error = this.extractError(err, 'Failed to approve some entries'); this.loadEntries(); this.loadStats(); }
    });
  }

  bulkReject(rows: any[], clear: () => void): void {
    const pending = rows.filter(r => r.status === 'pending');
    if (!pending.length) return;
    const reason = prompt(`Reason for rejecting ${pending.length} entr${pending.length === 1 ? 'y' : 'ies'} (optional):`);
    if (reason === null) return;
    forkJoin(pending.map(r => this.productionService.rejectIncomePaid(r._id, reason))).subscribe({
      next: () => { this.success = `${pending.length} entries rejected.`; clear(); this.loadEntries(); this.loadStats(); setTimeout(() => this.success = '', 3000); },
      error: (err) => { this.error = this.extractError(err, 'Failed to reject some entries'); this.loadEntries(); this.loadStats(); }
    });
  }

  loadEntries(): void {
    this.loading = true;
    this.productionService.getIncomePaidAdmin({
      status: this.statusFilter || undefined,
      fromDate: this.fromDateFilter || undefined,
      toDate: this.toDateFilter || undefined
    }).subscribe({
      next: (res) => { this.entries = res.entries; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  onFilterChange(): void {
    this.loadEntries();
  }

  viewEntry(entry: IncomePaidEntry): void {
    this.selectedEntry = entry;
  }

  closeView(): void {
    this.selectedEntry = null;
  }

  approve(entry: IncomePaidEntry): void {
    this.productionService.approveIncomePaid(entry._id).subscribe({
      next: () => {
        this.success = 'Income Paid approved.';
        this.loadStats();
        if (this.selectedEntry?._id === entry._id) this.closeView();
        this.loadEntries();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => { this.error = this.extractError(err, 'Failed to approve entry'); }
    });
  }

  reject(entry: IncomePaidEntry): void {
    const reason = prompt('Reason for rejecting this entry (optional):') || '';
    this.productionService.rejectIncomePaid(entry._id, reason).subscribe({
      next: () => {
        this.success = 'Income Paid rejected.';
        this.loadStats();
        if (this.selectedEntry?._id === entry._id) this.closeView();
        this.loadEntries();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => { this.error = this.extractError(err, 'Failed to reject entry'); }
    });
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = { pending: 'chip-warning', approved: 'chip-success', rejected: 'chip-danger' };
    return classes[status] || '';
  }

  /** Read-only linked-submission info for display in the queue table. */
  getEntrySubmission(entry: IncomePaidEntry): ProductionSubmission | null {
    const sub = entry.productionSubmission;
    return sub && typeof sub === 'object' ? sub as ProductionSubmission : null;
  }

  formatDatePaid(date: any): string {
    if (!date) return '';
    // Date Paid by Carrier is a calendar date, not a point in time — stored as
    // UTC midnight for the selected day, so it must be displayed using UTC
    // components. Converting to the viewer's local timezone would otherwise
    // roll the displayed date back by one day for timezones behind UTC.
    return new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  }

  private extractError(error: any, fallback: string): string {
    const body = error?.error;
    if (body?.errors?.length) {
      return body.errors.map((e: any) => e.message || e).join('; ');
    }
    return body?.message || error?.message || fallback;
  }
}
