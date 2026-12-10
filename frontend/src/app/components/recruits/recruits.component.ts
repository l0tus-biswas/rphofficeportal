import { Component, OnInit } from '@angular/core';
import { AgentService } from '../../services/agent.service';
import { AuthService } from '../../services/auth.service';
import { DtColumn } from '../../ui/data-table/data-table.component';

@Component({
  selector: 'app-recruits',
  templateUrl: './recruits.component.html',
  styleUrls: ['./recruits.component.css']
})
export class RecruitsComponent implements OnInit {
  recruits: any[] = [];
  stats: any = { total: 0, active: 0, inactive: 0, filtered: 0 };
  loading = false;
  statusView = 'all';
  views = [{ key: 'all', label: 'Everyone' }, { key: 'active', label: 'Active' }, { key: 'inactive', label: 'Inactive' }];
  myReferralCode = '';
  get referralLink(): string { return window.location.origin + '/apply?ref=' + this.myReferralCode; }
  columns: DtColumn[] = [
    { key: 'recruit', label: 'Recruit', locked: true, value: (r: any) => r.name + ' ' + r.email },
    { key: 'status', label: 'Status', value: (r: any) => this.getStatusText(r.isActive) },
    { key: 'role', label: 'Role' },
    { key: 'phone', label: 'Phone', value: (r: any) => r.phone || '' },
    { key: 'location', label: 'Location', value: (r: any) => [r.city, r.state].filter(x => !!x).join(', ') },
    { key: 'joined', label: 'Joined', type: 'date', value: (r: any) => r.createdAt },
    { key: 'referral', label: 'Referral code', hidden: true, value: (r: any) => r.referralCode || '' }
  ];
  get rows(): any[] {
    if (this.statusView === 'active') return this.recruits.filter(r => r.isActive);
    if (this.statusView === 'inactive') return this.recruits.filter(r => !r.isActive);
    return this.recruits;
  }
  initials(name: string): string { return (name || '?').split(/\s+/).map((p: string) => p[0]).slice(0, 2).join('').toUpperCase(); }
  error = '';
  
  // Filters
  statusFilter = 'all';
  searchTerm = '';
  sortBy = '-createdAt';
  
  // Pagination
  currentPage = 1;
  pageSize = 500;
  totalPages = 1;

  constructor(private agentService: AgentService, private authService: AuthService) { }

  ngOnInit(): void {
    this.myReferralCode = this.authService.getCurrentUser()?.referralCode || '';
    this.loadRecruits();
  }

  loadRecruits(): void {
    this.loading = true;
    this.error = '';
    
    const params = {
      page: this.currentPage,
      limit: this.pageSize,
      status: this.statusFilter !== 'all' ? this.statusFilter : undefined,
      search: this.searchTerm || undefined,
      sortBy: this.sortBy
    };
    
    this.agentService.getRecruits(params).subscribe({
      next: (response: any) => {
        this.recruits = response.recruits || [];
        this.stats = response.stats || { total: 0, active: 0, inactive: 0, filtered: 0 };
        this.totalPages = response.pagination?.pages || 1;
        this.loading = false;
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to load recruits';
        this.loading = false;
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadRecruits();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadRecruits();
  }

  onSortChange(sortBy: string): void {
    this.sortBy = sortBy;
    this.currentPage = 1;
    this.loadRecruits();
  }

  getStatusBadgeClass(isActive: boolean): string {
    return isActive ? 'bg-success' : 'bg-secondary';
  }

  getStatusText(isActive: boolean): string {
    return isActive ? 'Active' : 'Inactive';
  }

  copiedCode: string | null = null;

  getRoleIcon(role: string): string {
    const icons: any = {
      'admin': 'bi-shield-fill-check',
      'agent': 'bi-briefcase-fill',
      'recruit': 'bi-person-fill'
    };
    return icons[role] || 'bi-person';
  }

  copyToClipboard(code: string): void {
    const baseUrl = window.location.origin;
    const fullUrl = `${baseUrl}/apply?ref=${code}`;
    
    navigator.clipboard.writeText(fullUrl).then(() => {
      this.copiedCode = code;
      setTimeout(() => {
        this.copiedCode = null;
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy:', err);
    });
  }
}
