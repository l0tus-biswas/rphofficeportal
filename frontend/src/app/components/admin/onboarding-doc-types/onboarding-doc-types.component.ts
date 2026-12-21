import { ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { OnboardingHubService, OnboardingDocType } from '../../../services/onboarding-hub.service';

@Component({
  selector: 'app-onboarding-doc-types',
  templateUrl: './onboarding-doc-types.component.html',
  styleUrls: ['./onboarding-doc-types.component.css']
})
export class OnboardingDocTypesComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  docTypes: OnboardingDocType[] = [];
  loading = true;
  error = '';
  success = '';

  showForm = false;
  editMode = false;
  editingId = '';
  saving = false;

  form: Partial<OnboardingDocType> = this.blankForm();

  columns: DtColumn[] = [
    { key: 'name', label: 'Document type', locked: true, width: '15rem' },
    { key: 'description', label: 'Description', value: (d: any) => d.description || '' },
    { key: 'required', label: 'Required', align: 'center', value: (d: any) => (d.required ? 'Yes' : 'No') },
    { key: 'agentCanUpload', label: 'Agent upload', align: 'center', value: (d: any) => (d.agentCanUpload ? 'Yes' : 'No') },
    { key: 'agentCanDelete', label: 'Agent delete', align: 'center', value: (d: any) => (d.agentCanDelete ? 'Yes' : 'No') },
    { key: 'isReadOnlyLink', label: 'Read-only link', align: 'center', value: (d: any) => (d.isReadOnlyLink ? 'Yes' : 'No') },
    { key: 'isActive', label: 'Status', align: 'center', value: (d: any) => (d.isActive ? 'Active' : 'Inactive') }
  ];

  get requiredCount(): number { return this.docTypes.filter(d => d.required).length; }
  get activeCount(): number { return this.docTypes.filter(d => d.isActive).length; }

  /** Drag-to-reorder: renumber sortOrder 1..n and save only the rows whose position changed. */
  onReorder(next: any[]): void {
    const changed = next.map((d, i) => ({ d, order: i + 1 })).filter(x => x.d._id && x.d.sortOrder !== x.order);
    this.docTypes = next.map((d, i) => ({ ...d, sortOrder: i + 1 }));
    if (!changed.length) return;
    forkJoin(changed.map(x => this.onboardingHubService.updateDocType(x.d._id!, { sortOrder: x.order }))).subscribe({
      next: () => { this.success = 'Order saved'; setTimeout(() => this.success = '', 2500); },
      error: () => { this.error = 'Failed to save the new order'; this.loadDocTypes(); }
    });
  }

  constructor(private onboardingHubService: OnboardingHubService) {}

  ngOnInit(): void { this.loadDocTypes(); }

  blankForm(): Partial<OnboardingDocType> {
    return {
      name: '',
      description: '',
      required: false,
      agentCanUpload: true,
      agentCanDelete: true,
      isReadOnlyLink: false,
      sortOrder: 0,
      isActive: true
    };
  }

  loadDocTypes(): void {
    this.loading = true;
    this.onboardingHubService.getAllDocTypes().subscribe({
      next: (types) => { this.docTypes = types; this.loading = false; },
      error: () => { this.error = 'Failed to load document types'; this.loading = false; }
    });
  }

  openNew(): void {
    this.editMode = false;
    this.editingId = '';
    this.form = this.blankForm();
    this.showForm = true;
    this.error = '';
  }

  openEdit(dt: OnboardingDocType): void {
    this.editMode = true;
    this.editingId = dt._id || '';
    this.form = { ...dt };
    this.showForm = true;
    this.error = '';
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = '';
  }

  save(): void {
    if (!this.form.name?.trim()) { this.error = 'Name is required'; return; }
    this.saving = true;
    this.error = '';

    const obs = this.editMode
      ? this.onboardingHubService.updateDocType(this.editingId, this.form)
      : this.onboardingHubService.createDocType(this.form);

    obs.subscribe({
      next: () => {
        this.success = `Document type ${this.editMode ? 'updated' : 'created'} successfully`;
        this.closeForm();
        this.loadDocTypes();
        this.saving = false;
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Save failed';
        this.saving = false;
      }
    });
  }

  toggleActive(dt: OnboardingDocType): void {
    if (!dt._id) return;
    const newState = !dt.isActive;
    this.onboardingHubService.updateDocType(dt._id, { isActive: newState }).subscribe({
      next: () => {
        this.success = `Document type ${newState ? 'activated' : 'deactivated'}`;
        this.loadDocTypes();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.error = 'Failed to update document type'; }
    });
  }

  async deleteDocType(dt: OnboardingDocType): Promise<void> {
    if (!dt._id) return;
    if (!(await this.confirmSvc.ask(`Permanently delete "${dt.name}"? This cannot be undone.`))) return;
    this.onboardingHubService.deleteDocType(dt._id).subscribe({
      next: () => {
        this.success = `"${dt.name}" deleted`;
        this.loadDocTypes();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => { this.error = err.error?.message || 'Delete failed'; }
    });
  }
}
