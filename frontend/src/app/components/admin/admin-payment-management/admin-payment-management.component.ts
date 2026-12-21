import { ConfirmService } from '../../../ui/feedback.service';
import { getAppTimezone } from '../../../services/timezone.service';
import { Component, OnInit, inject } from '@angular/core';
import { PaymentService } from '../../../services/payment.service';
import { DtColumn } from '../../../ui/data-table/data-table.component';

@Component({
  selector: 'app-admin-payment-management',
  templateUrl: './admin-payment-management.component.html',
  styleUrls: ['./admin-payment-management.component.css', '../admin-shared.css']
})
export class AdminPaymentManagementComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  activeTab = 'payments';
  
  // Payments
  payments: any[] = [];
  paymentStats: any[] = [];
  paymentFilters = { type: '', status: '', userId: '', search: '' };
  paymentPage = 1;
  paymentLimit = 20;
  paymentTotal = 0;
  paymentPages = 0;
  
  // Subscriptions
  subscriptions: any[] = [];
  subscriptionStats: any[] = [];
  subscriptionFilter = '';
  subscriptionPage = 1;
  subscriptionLimit = 20;
  subscriptionTotal = 0;
  subscriptionPages = 0;
  
  // Settings
  paymentSettings: any = null;
  settingsLoading = false;
  savingSettings = false;
  editSettings: any = null;
  
  loading = false;
  subsLoading = false;
  error = '';
  successMsg = '';


  paymentColumns: DtColumn[] = [
    { key: 'createdAt', label: 'Date', type: 'date', width: '120px' },
    { key: 'user', label: 'User', locked: true, value: (p: any) => (p.user?.name || 'Deleted User') + ' ' + (p.user?.email || ''), width: '220px' },
    { key: 'type', label: 'Type', value: (p: any) => (p.type === 'setup_fee' || p.type === 'one-time') ? 'Setup fee' : (p.type || '') },
    { key: 'description', label: 'Description', value: (p: any) => p.description || '' },
    { key: 'status', label: 'Status' },
    { key: 'amount', label: 'Amount', align: 'end', value: (p: any) => (p.amount || 0) / 100, type: 'currency' }
  ];
  subColumns: DtColumn[] = [
    { key: 'user', label: 'User', locked: true, value: (s: any) => (s.user?.name || 'Deleted User') + ' ' + (s.user?.email || ''), width: '220px' },
    { key: 'status', label: 'Status' },
    { key: 'amount', label: 'Amount', align: 'end', value: (s: any) => (s.amount || 0) / 100, type: 'currency' },
    { key: 'period', label: 'Period', value: (s: any) => s.currentPeriodEnd || '' },
    { key: 'access', label: 'Access', value: (s: any) => s.user?.paymentAccessEnabled ? 'Enabled' : 'Disabled' }
  ];

  private statAmount(statuses: string[]): number {
    return this.paymentStats.filter(s => statuses.includes(s._id)).reduce((a, s) => a + (s.totalAmount || 0), 0);
  }
  private statCount(stats: any[], statuses: string[]): number {
    return stats.filter(s => statuses.includes(s._id)).reduce((a, s) => a + (s.count || 0), 0);
  }
  get collectedAmount(): number { return this.statAmount(['succeeded', 'completed']); }
  get collectedCount(): number { return this.statCount(this.paymentStats, ['succeeded', 'completed']); }
  get pendingAmount(): number { return this.statAmount(['pending']); }
  get pendingCount(): number { return this.statCount(this.paymentStats, ['pending']); }
  get failedAmount(): number { return this.statAmount(['failed']); }
  get failedCount(): number { return this.statCount(this.paymentStats, ['failed']); }
  get activeSubCount(): number { return this.statCount(this.subscriptionStats, ['active']); }
  get pastDueCount(): number { return this.statCount(this.subscriptionStats, ['past_due', 'unpaid']); }
  /** Estimated MRR = active subscriptions x current monthly price. */
  get mrr(): number { return this.activeSubCount * (this.paymentSettings?.monthlyPrice || 0); }

  filterByStatus(status: string): void {
    this.activeTab = 'payments';
    this.paymentFilters.status = this.paymentFilters.status === status ? '' : status;
    this.applyPaymentFilters();
  }

  get hasPaymentFilters(): boolean {
    const f = this.paymentFilters;
    return !!(f.type || f.status || f.search);
  }

  constructor(private paymentService: PaymentService) { }

  ngOnInit(): void {
    this.loadPaymentSettings();
    this.loadPayments();
    this.loadSubscriptions();
  }

  setTab(tab: string): void {
    this.activeTab = tab;
    this.error = '';
    this.successMsg = '';
  }

  loadPaymentSettings(): void {
    this.settingsLoading = true;
    this.paymentService.getPaymentSettings().subscribe({
      next: (response: any) => {
        this.paymentSettings = response;
        this.settingsLoading = false;
      },
      error: (error: any) => {
        console.error('Error loading payment settings:', error);
        this.settingsLoading = false;
      }
    });
  }

  loadPayments(): void {
    this.loading = true;
    this.error = '';
    this.paymentService.getAllPayments(this.paymentPage, this.paymentLimit, this.paymentFilters).subscribe({
      next: (response: any) => {
        this.payments = response.payments || [];
        this.paymentStats = response.stats || [];
        this.paymentTotal = response.pagination?.total || 0;
        this.paymentPages = response.pagination?.pages || 0;
        this.loading = false;
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to load payments';
        this.loading = false;
      }
    });
  }

  loadSubscriptions(): void {
    this.subsLoading = true;
    this.paymentService.getAllSubscriptions(this.subscriptionPage, this.subscriptionLimit, this.subscriptionFilter).subscribe({
      next: (response: any) => {
        this.subscriptions = response.subscriptions || [];
        this.subscriptionStats = response.stats || [];
        this.subscriptionTotal = response.pagination?.total || 0;
        this.subscriptionPages = response.pagination?.pages || 0;
        this.subsLoading = false;
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to load subscriptions';
        this.subsLoading = false;
      }
    });
  }

  async enableAccess(sub: any): Promise<void> {
    const userName = sub.user?.name || 'this user';
    const userId = sub.user?._id;
    if (!userId) return;
    if (!(await this.confirmSvc.ask(`Enable payment access for ${userName}?`))) return;

    this.paymentService.enablePaymentAccess(userId).subscribe({
      next: () => {
        this.successMsg = `Payment access enabled for ${userName}`;
        this.loadSubscriptions();
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to enable access';
      }
    });
  }

  async disableAccess(sub: any): Promise<void> {
    const userName = sub.user?.name || 'this user';
    const userId = sub.user?._id;
    if (!userId) return;
    if (!(await this.confirmSvc.ask(`Disable payment access for ${userName}?`))) return;

    this.paymentService.disablePaymentAccess(userId).subscribe({
      next: () => {
        this.successMsg = `Payment access disabled for ${userName}`;
        this.loadSubscriptions();
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to disable access';
      }
    });
  }

  async cancelSubscription(sub: any): Promise<void> {
    const userName = sub.user?.name || 'this user';
    const userId = sub.user?._id;
    if (!userId) return;
    if (!(await this.confirmSvc.ask(`Cancel subscription for ${userName}? This action cannot be undone.`))) return;

    this.paymentService.cancelSubscription(userId).subscribe({
      next: () => {
        this.successMsg = 'Subscription canceled successfully';
        this.loadSubscriptions();
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to cancel subscription';
      }
    });
  }

  applyPaymentFilters(): void {
    this.paymentPage = 1;
    this.loadPayments();
  }

  clearPaymentFilters(): void {
    this.paymentFilters = { type: '', status: '', userId: '', search: '' };
    this.paymentPage = 1;
    this.loadPayments();
  }

  applySubscriptionFilter(): void {
    this.subscriptionPage = 1;
    this.loadSubscriptions();
  }

  clearSubscriptionFilter(): void {
    this.subscriptionFilter = '';
    this.subscriptionPage = 1;
    this.loadSubscriptions();
  }

  // Pagination
  goToPaymentPage(page: number): void {
    if (page < 1 || page > this.paymentPages) return;
    this.paymentPage = page;
    this.loadPayments();
  }

  goToSubscriptionPage(page: number): void {
    if (page < 1 || page > this.subscriptionPages) return;
    this.subscriptionPage = page;
    this.loadSubscriptions();
  }

  get paymentPageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.paymentPage - 2);
    const end = Math.min(this.paymentPages, this.paymentPage + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  get subscriptionPageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.subscriptionPage - 2);
    const end = Math.min(this.subscriptionPages, this.subscriptionPage + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  // Settings
  startEditSettings(): void {
    this.editSettings = {
      oneTimePrice: (this.paymentSettings?.oneTimePrice || 0) / 100,
      monthlyPrice: (this.paymentSettings?.monthlyPrice || 0) / 100,
      monthlyPriceId: this.paymentSettings?.monthlyPriceId || ''
    };
  }

  cancelEditSettings(): void {
    this.editSettings = null;
  }

  saveSettings(): void {
    if (!this.editSettings) return;
    this.savingSettings = true;
    this.paymentService.updatePaymentSettings({
      oneTimePrice: Math.round(this.editSettings.oneTimePrice * 100),
      monthlyPrice: Math.round(this.editSettings.monthlyPrice * 100),
      monthlyPriceId: this.editSettings.monthlyPriceId
    }).subscribe({
      next: () => {
        this.successMsg = 'Payment settings updated successfully';
        this.editSettings = null;
        this.savingSettings = false;
        this.loadPaymentSettings();
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to update settings';
        this.savingSettings = false;
      }
    });
  }

  formatAmount(cents: number): string {
    if (!cents && cents !== 0) return '$0.00';
    return '$' + (cents / 100).toFixed(2);
  }

  formatDate(date: any): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', { timeZone: getAppTimezone(), 
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getStatusBadge(status: string): string {
    const map: any = {
      'succeeded': 'chip chip-success',
      'completed': 'chip chip-success',
      'pending': 'chip chip-warning',
      'failed': 'chip chip-danger',
      'refunded': 'chip chip-info',
      'active': 'chip chip-success',
      'past_due': 'chip chip-warning',
      'canceled': 'chip',
      'unpaid': 'chip chip-danger',
      'incomplete': 'chip chip-warning'
    };
    return map[status] || 'chip';
  }

  statTone(status: string): string {
    const map: any = {
      succeeded: 'kpi-success', completed: 'kpi-success', active: 'kpi-success',
      pending: 'kpi-gold', past_due: 'kpi-gold', incomplete: 'kpi-gold',
      failed: 'kpi-danger', unpaid: 'kpi-danger', refunded: 'kpi-info'
    };
    return map[status] || '';
  }

  dismissAlert(): void {
    this.error = '';
    this.successMsg = '';
  }
}
