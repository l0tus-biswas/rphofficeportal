import { ConfirmService } from '../../ui/feedback.service';
import { getAppTimezone } from '../../services/timezone.service';
import { DtColumn, DtQuery } from '../../ui/data-table/data-table.component';
import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ProductionService, ProductionSubmission, ProductionFilters, STATUS_VALUES, CustomFieldDef } from '../../services/production.service';
import { CarrierService, Carrier } from '../../services/carrier.service';
import { AuthService } from '../../services/auth.service';
import { AdminService } from '../../services/admin.service';
import { ProductTypeService, ProductType } from '../../services/product-type.service';
import { User } from '../../models/user.model';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-production',
  templateUrl: './production.component.html',
  styleUrls: ['./production.component.css']
})
export class ProductionComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  submissions: ProductionSubmission[] = [];
  carriers: Carrier[] = [];
  agents: User[] = [];
  
  loading = true;
  error = '';
  success = '';
  isAdmin = false;
  
  // Pagination
  currentPage = 1;
  totalPages = 1;
  totalSubmissions = 0;
  
  columns: DtColumn[] = [];

  views = [
    { key: 'all', label: 'All', icon: 'bi-collection' },
    { key: 'In Force', label: 'In force', icon: 'bi-shield-check' },
    { key: 'Pending', label: 'Pending', icon: 'bi-hourglass-split' },
    { key: 'Submitted', label: 'Submitted', icon: 'bi-send' },
    { key: 'Cancelled', label: 'Cancelled', icon: 'bi-x-circle' },
    { key: 'attention', label: 'High priority', icon: 'bi-flag' }
  ];

  get activeView(): string {
    const f = this.filters;
    if (!f.status && !f.priority) return 'all';
    if (f.status && !f.priority && this.views.some(v => v.key === f.status)) return f.status;
    if (f.priority === 'High' && !f.status) return 'attention';
    return '';
  }

  get inForceRate(): number | null {
    const s = this.stats?.summary;
    return s && s.totalSubmissions ? Math.round(((s.inForceCount || 0) / s.totalSubmissions) * 100) : null;
  }

  applyView(key: string): void {
    this.filters.status = '';
    this.filters.priority = '';
    if (key === 'attention') this.filters.priority = 'High';
    else if (key !== 'all') this.filters.status = key;
    this.applyFilters();
  }

  private buildColumns(): void {
    const cols: DtColumn[] = [
      { key: 'date', label: 'Date', type: 'date', sortField: 'submissionDate', value: (r: any) => r.submissionDate },
      ...(this.isAdmin ? [{ key: 'agent', label: 'Agent', sortable: false, value: (r: any) => r.agent?.name || '' } as DtColumn] : []),
      { key: 'client', label: 'Client', sortField: 'clientName', value: (r: any) => r.clientName },
      { key: 'product', label: 'Product', sortField: 'productSold', value: (r: any) => r.productSold },
      { key: 'category', label: 'Category', sortField: 'productCategory', value: (r: any) => r.productCategory, hidden: true },
      { key: 'carrier', label: 'Carrier', sortable: false, value: (r: any) => r.carrier?.name || '' },
      { key: 'premium', label: 'Premium', type: 'currency', sortField: 'premiumAmount', value: (r: any) => r.premiumAmount },
      { key: 'members', label: 'Members', type: 'number', sortable: false, value: (r: any) => r.numberOfMembers, hidden: true },
      { key: 'priority', label: 'Priority', sortField: 'priority', value: (r: any) => r.priority || '', hidden: true },
      { key: 'status', label: 'Status', sortField: 'status', value: (r: any) => r.status },
      { key: 'inForceDate', label: 'In-force date', type: 'date', sortable: false, value: (r: any) => r.inForceDate, hidden: true },
      ...this.customFieldDefs.map(cf => ({ key: 'cf_' + cf.key, label: cf.label, hidden: true, sortable: false, value: (r: any) => this.getCustomFieldValue(r, cf.key) } as DtColumn)),
      { key: 'notes', label: 'Notes', sortable: false, value: (r: any) => r.notes || '', hidden: true }
    ];
    this.columns = cols;
  }

  // Filters
  filters: ProductionFilters = {
    page: 1,
    limit: 10,
    agentId: '',
    productSold: '',
    carrier: '',
    status: '',
    priority: ''
  };
  
  // 8.5: Date preset active label
  activeDatePreset = '';
  showAdvanced = false;
  datePresets = [
    { key: '30d', label: '30d' }, { key: '60d', label: '60d' }, { key: '90d', label: '90d' },
    { key: '6mo', label: '6mo' }, { key: '12mo', label: '12mo' }, { key: 'all', label: 'All' }
  ];

  get activeFilterChips(): { key: string; label: string }[] {
    const f = this.filters;
    const chips: { key: string; label: string }[] = [];
    if (f.productSold) chips.push({ key: 'productSold', label: f.productSold });
    if (f.status) chips.push({ key: 'status', label: f.status });
    if (f.priority) chips.push({ key: 'priority', label: 'Priority: ' + f.priority });
    if (f.agentId) chips.push({ key: 'agentId', label: this.agents.find(a => a._id === f.agentId)?.name || 'Agent' });
    if (f.carrier) chips.push({ key: 'carrier', label: this.carriers.find(c => c._id === f.carrier)?.name || 'Carrier' });
    if (f.startDate || f.endDate) chips.push({ key: 'dates', label: (f.startDate || '…') + ' → ' + (f.endDate || '…') });
    return chips;
  }

  removeFilter(key: string): void {
    if (key === 'dates') { this.filters.startDate = undefined; this.filters.endDate = undefined; this.activeDatePreset = ''; }
    else { (this.filters as any)[key] = ''; }
    this.applyFilters();
  }

  getStatusChipClass(status: string): string {
    const m: any = { 'Submitted': 'chip-info', 'Pending': 'chip-warning', 'In Force': 'chip-success', 'Cancelled': 'chip-danger' };
    return m[status] || '';
  }

  getPriorityChipClass(priority: string): string {
    const m: any = { 'Medium': 'chip-info', 'High': 'chip-warning', 'Urgent': 'chip-danger' };
    return m[priority] || '';
  }

  // Product types — loaded dynamically from API
  productTypes: string[] = [];
  productCategoryMap: Record<string, string> = {};
  statusValues = STATUS_VALUES;
  
  // All users (agents + admins) can record the full set of production statuses
  // (Submitted, Pending, In Force, Lapsed, Cancelled) so records stay accurate.
  get allowedStatuses(): string[] {
    return this.statusValues;
  }
  
  // Form for new/edit submission
  showForm = false;
  editMode = false;
  currentSubmission: Partial<ProductionSubmission> = { customFields: {} };
  saving = false; // Prevents duplicate submissions
  
  // Stats
  stats: any = null;

  // Team Report
  showTeamReport = false;
  teamReport: any = null;
  teamReportWindow = 30;
  teamReportLoading = false;

  // 8.2: Custom fields
  customFieldDefs: CustomFieldDef[] = [];
  showCustomFieldsConfig = false;
  editingCustomFields: CustomFieldDef[] = [];
  customFieldsSaving = false;

  constructor(
    private productionService: ProductionService,
    private carrierService: CarrierService,
    private authService: AuthService,
    private adminService: AdminService,
    private productTypeService: ProductTypeService,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    const user = this.authService.getCurrentUser();
    this.isAdmin = user?.role === 'admin';
    this.buildColumns();
    
    this.loadProductTypes();
    this.loadCarriers();
    this.loadCustomFields();
    if (this.isAdmin) {
      this.loadAgents();
    }
    // The data table asks for the first page itself (with the user's saved page size).
    this.loadStats();
  }

  onTableQuery(q: DtQuery): void {
    this.filters.page = q.page + 1;
    this.filters.limit = q.pageSize;
    this.filters.q = q.query;
    this.filters.sort = q.sortField;
    this.filters.dir = q.sortDir;
    this.loadSubmissions();
  }

  loadProductTypes(): void {
    this.productTypeService.getProducts(true).subscribe({
      next: (response) => {
        this.productTypes = response.products.map((p: ProductType) => p.name).sort((a, b) => a.localeCompare(b));
        this.productCategoryMap = {};
        response.products.forEach((p: ProductType) => {
          this.productCategoryMap[p.name] = p.category;
        });
      },
      error: () => {
        // Fallback to a basic list if the API fails
        this.productTypes = [
          'Term Life Insurance', 'Whole Life Insurance', 'Indexed Universal Life (IUL)',
          'Final Expense / Burial Insurance', 'Accident Insurance', 'Cancer Insurance',
          'Critical Illness Insurance', 'Hospital Indemnity', 'Short-Term Disability Insurance',
          'Long-Term Disability Insurance', 'Dental Insurance', 'Vision Insurance',
          'Long-Term Care Insurance', 'Medicare Advantage', 'Medicare Supplement (Medigap)',
          'ACA Marketplace Health Insurance', 'Fixed Annuities', 'Indexed Annuities', 'Other'
        ];
        this.productCategoryMap = {
          'Medicare Advantage': 'Medicare',
          'Medicare Supplement (Medigap)': 'Medicare',
          'ACA Marketplace Health Insurance': 'Health Insurance',
          'Term Life Insurance': 'Life Insurance',
          'Whole Life Insurance': 'Life Insurance',
          'Indexed Universal Life (IUL)': 'Life Insurance',
          'Final Expense / Burial Insurance': 'Life Insurance',
          'Accident Insurance': 'Supplemental Insurance',
          'Cancer Insurance': 'Supplemental Insurance',
          'Critical Illness Insurance': 'Supplemental Insurance',
          'Hospital Indemnity': 'Supplemental Insurance',
          'Short-Term Disability Insurance': 'Supplemental Insurance',
          'Long-Term Disability Insurance': 'Supplemental Insurance',
          'Dental Insurance': 'Supplemental Insurance',
          'Vision Insurance': 'Supplemental Insurance',
          'Long-Term Care Insurance': 'Supplemental Insurance',
          'Fixed Annuities': 'Retirement / Annuities',
          'Indexed Annuities': 'Retirement / Annuities',
        };
      }
    });
  }

  loadSubmissions(): void {
    this.loading = true;
    this.error = '';
    
    this.productionService.getProductionSubmissions(this.filters).subscribe({
      next: (response) => {
        this.submissions = response.submissions;
        this.currentPage = response.pagination.page;
        this.totalPages = response.pagination.pages;
        this.totalSubmissions = response.pagination.total;
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading submissions:', error);
        this.error = 'Failed to load production submissions';
        this.loading = false;
      }
    });
  }

  loadCarriers(): void {
    this.carrierService.getAllCarriers(true).subscribe({
      next: (carriers) => {
        this.carriers = carriers;
      },
      error: (error) => {
        console.error('Error loading carriers:', error);
      }
    });
  }

  loadAgents(): void {
    this.adminService.getAllAgents().subscribe({
      next: (response: any) => {
        this.agents = Array.isArray(response) ? response : (response.users || []);
      },
      error: (error: any) => {
        console.error('Error loading agents:', error);
      }
    });
  }

  loadStats(): void {
    const statsFilters: any = {};
    if (this.filters.agentId) statsFilters.agentId = this.filters.agentId;
    if (this.filters.startDate) statsFilters.startDate = this.filters.startDate;
    if (this.filters.endDate) statsFilters.endDate = this.filters.endDate;
    if (this.filters.status) statsFilters.status = this.filters.status;
    if (this.filters.productSold) statsFilters.productSold = this.filters.productSold;
    if (this.filters.carrier) statsFilters.carrier = this.filters.carrier;
    if ((this.filters as any).priority) statsFilters.priority = (this.filters as any).priority;
    
    this.productionService.getProductionStats(statsFilters).subscribe({
      next: (stats) => {
        this.stats = stats;
      },
      error: (error) => {
        console.error('Error loading stats:', error);
      }
    });
  }

  applyFilters(): void {
    this.filters.page = 1;
    this.loadSubmissions();
    this.loadStats();
    // Refresh team report to stay in sync with visible records
    if (this.showTeamReport) {
      this.loadTeamReport();
    }
  }

  clearFilters(): void {
    this.filters = { page: 1, limit: this.filters.limit, q: this.filters.q, sort: this.filters.sort, dir: this.filters.dir, agentId: '', productSold: '', carrier: '', status: '', priority: '' };
    this.activeDatePreset = '';
    this.loadSubmissions();
    this.loadStats();
    if (this.showTeamReport) {
      this.loadTeamReport();
    }
  }

  exportCsv(): void {
    this.productionService.exportProductionCsv(this.filters).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `production-export-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        console.error('Error exporting CSV:', error);
        this.error = 'Failed to export CSV';
      }
    });
  }

  changePage(page: number): void {
    this.filters.page = page;
    this.loadSubmissions();
  }

  openNewSubmissionForm(): void {
    this.showForm = true;
    this.editMode = false;
    this.error = '';
    const cf: Record<string, any> = {};
    this.customFieldDefs.forEach(d => cf[d.key] = d.type === 'checkbox' ? false : '');
    this.currentSubmission = {
      submissionDate: new Date().toISOString().split('T')[0] as any,
      clientName: '',
      productSold: '',
      productCategory: 'Life Insurance',
      carrier: '',
      premiumAmount: 0,
      notes: '',
      status: 'Submitted',
      numberOfMembers: null,
      priority: null,
      isTrainingPeriod: false,
      customFields: cf
    };
  }

  onProductChange(product: string): void {
    this.currentSubmission.productCategory = (this.productCategoryMap[product] as any) || 'Life Insurance';
  }

  editSubmission(submission: ProductionSubmission): void {
    this.showForm = true;
    this.editMode = true;
    this.error = '';
    this.currentSubmission = {
      ...submission,
      submissionDate: submission.submissionDate ? new Date(submission.submissionDate).toISOString().split('T')[0] as any : '',
      carrier: submission.carrier._id,
      customFields: submission.customFields || {}
    };
  }

  cancelForm(): void {
    this.showForm = false;
    this.editMode = false;
    this.error = '';
    this.currentSubmission = { customFields: {} };
  }

  saveSubmission(): void {
    if (this.saving) return; // Prevent duplicate submissions
    
    const premiumMissing = this.currentSubmission.premiumAmount == null || String(this.currentSubmission.premiumAmount) === '';
    if (!this.currentSubmission.clientName || !this.currentSubmission.productSold || 
        !this.currentSubmission.carrier || premiumMissing) {
      this.error = 'Please fill in all required fields';
      return;
    }
    
    if (this.currentSubmission.productSold === 'Other' && !this.currentSubmission.productOtherDescription) {
      this.error = 'Please provide a description for "Other" product type';
      return;
    }

    this.saving = true;
    
    if (this.editMode && this.currentSubmission._id) {
      this.productionService.updateProductionSubmission(
        this.currentSubmission._id,
        this.currentSubmission
      ).subscribe({
        next: () => {
          this.success = 'Submission updated successfully';
          this.saving = false;
          this.cancelForm();
          this.loadSubmissions();
          this.loadStats();
          setTimeout(() => this.success = '', 3000);
        },
        error: (error) => {
          console.error('Error updating submission:', error);
          this.error = this.extractError(error, 'Failed to update submission');
          this.saving = false;
        }
      });
    } else {
      this.productionService.createProductionSubmission(this.currentSubmission).subscribe({
        next: () => {
          this.success = 'Submission created successfully';
          this.saving = false;
          this.cancelForm();
          this.loadSubmissions();
          this.loadStats();
          setTimeout(() => this.success = '', 3000);
        },
        error: (error) => {
          console.error('Error creating submission:', error);
          this.error = this.extractError(error, 'Failed to create submission');
          this.saving = false;
        }
      });
    }
  }

  /** Pull the real server error message (validation detail or message) so the
   *  user sees WHY a submission failed instead of a generic error. */
  private extractError(error: any, fallback: string): string {
    const body = error?.error;
    if (body?.errors?.length) {
      return body.errors.map((e: any) => e.message || e).join('; ');
    }
    return body?.message || error?.message || fallback;
  }

  async deleteSubmission(id: string): Promise<void> {
    if (!(await this.confirmSvc.ask('Are you sure you want to delete this submission?'))) return;
    
    this.productionService.deleteProductionSubmission(id).subscribe({
      next: () => {
        this.success = 'Submission deleted successfully';
        this.loadSubmissions();
        this.loadStats();
        setTimeout(() => this.success = '', 3000);
      },
      error: (error) => {
        console.error('Error deleting submission:', error);
        this.error = 'Failed to delete submission';
      }
    });
  }

  toggleTeamReport(): void {
    this.showTeamReport = !this.showTeamReport;
    if (this.showTeamReport && !this.teamReport) {
      this.loadTeamReport();
    }
  }

  loadTeamReport(): void {
    this.teamReportLoading = true;
    let url = `${environment.apiUrl}/production/team-report?window=${this.teamReportWindow}`;
    // Pass the same filters the table uses so totals match visible records
    if (this.filters.agentId) url += `&agentId=${this.filters.agentId}`;
    if (this.filters.productSold) url += `&productSold=${encodeURIComponent(this.filters.productSold)}`;
    if (this.filters.carrier) url += `&carrier=${this.filters.carrier}`;
    if (this.filters.startDate) url += `&startDate=${this.filters.startDate}`;
    if (this.filters.endDate) url += `&endDate=${this.filters.endDate}`;
    if (this.filters.priority) url += `&priority=${this.filters.priority}`;
    this.http.get<any>(url).subscribe({
      next: (data) => { this.teamReport = data; this.teamReportLoading = false; },
      error: () => { this.teamReportLoading = false; }
    });
  }

  formatDate(date: any): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString('en-US', { timeZone: getAppTimezone() });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = {
      'Submitted': 'bg-info',
      'Pending': 'bg-warning',
      'In Force': 'bg-success',
      'Lapsed': 'bg-secondary',
      'Cancelled': 'bg-danger',
      'Lost': 'bg-dark'
    };
    return classes[status] || 'bg-secondary';
  }

  getCategoryBadgeClass(category: string | undefined): string {
    const classes: any = {
      'Life Insurance':                   'bg-primary',
      'Supplemental Insurance':           'bg-info text-dark',
      'Health Insurance':                 'bg-success',
      'Medicare':                         'bg-warning text-dark',
      'Retirement / Annuities':           'bg-purple text-white',
      'Property & Casualty - Personal':   'bg-secondary',
      'Property & Casualty - Commercial': 'bg-dark'
    };
    return (category && classes[category]) || 'bg-secondary';
  }

  getPriorityBadgeClass(priority: string): string {
    const classes: any = {
      'Low': 'bg-secondary',
      'Medium': 'bg-info text-dark',
      'High': 'bg-warning text-dark',
      'Urgent': 'bg-danger'
    };
    return classes[priority] || 'bg-secondary';
  }

  // --- 8.5: Date preset filters ---
  setDatePreset(preset: string): void {
    this.activeDatePreset = preset;
    const now = new Date();
    let start: Date | undefined;
    switch (preset) {
      case '30d':  start = new Date(now.getTime() - 30 * 86400000); break;
      case '60d':  start = new Date(now.getTime() - 60 * 86400000); break;
      case '90d':  start = new Date(now.getTime() - 90 * 86400000); break;
      case '6mo':  start = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()); break;
      case '12mo': start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()); break;
      default:     start = undefined; break;
    }
    this.filters.startDate = start ? start.toISOString().split('T')[0] : undefined;
    this.filters.endDate = preset === 'all' ? undefined : now.toISOString().split('T')[0];
    this.applyFilters();
  }

  // --- 8.2: Custom field configuration ---
  loadCustomFields(): void {
    this.productionService.getCustomFields().subscribe({
      next: (res) => { this.customFieldDefs = res.fields; this.buildColumns(); },
      error: () => {}
    });
  }

  openCustomFieldsConfig(): void {
    this.editingCustomFields = this.customFieldDefs.map(f => ({ ...f }));
    this.showCustomFieldsConfig = true;
  }

  trackCustomField(index: number): number {
    return index;
  }

  addCustomField(): void {
    this.editingCustomFields.push({ key: '', label: '', type: 'text', required: false });
  }

  removeCustomField(i: number): void {
    this.editingCustomFields.splice(i, 1);
  }

  saveCustomFieldsConfig(): void {
    // auto-generate keys from labels
    this.editingCustomFields.forEach(f => {
      if (!f.key && f.label) {
        f.key = f.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/(^_|_$)/g, '');
      }
    });
    this.customFieldsSaving = true;
    this.productionService.saveCustomFields(this.editingCustomFields).subscribe({
      next: (res: any) => {
        this.customFieldDefs = res.fields || this.editingCustomFields; this.buildColumns();
        this.customFieldsSaving = false;
        this.showCustomFieldsConfig = false;
        this.success = 'Custom fields saved';
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.customFieldsSaving = false; this.error = 'Failed to save custom fields'; }
    });
  }

  cancelCustomFieldsConfig(): void {
    this.showCustomFieldsConfig = false;
  }

  getOptionsString(f: CustomFieldDef): string {
    return (f.options || []).join(', ');
  }

  setOptionsFromString(f: CustomFieldDef, value: string): void {
    f.options = value.split(',').map(s => s.trim()).filter(s => s.length > 0);
  }

  getCustomFieldValue(submission: ProductionSubmission, key: string): string {
    if (!submission.customFields) return '—';
    const val = submission.customFields[key];
    if (val == null || val === '') return '—';
    if (typeof val === 'boolean') return val ? 'Yes' : 'No';
    return String(val);
  }

  /** Generate pagination page numbers with ellipsis support */
  get paginationPages(): (number | string)[] {
    const total = this.totalPages;
    const current = this.currentPage;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: (number | string)[] = [1];
    if (current > 3) pages.push('...');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  }
}
