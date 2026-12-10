import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { CarrierService, Carrier, CarrierDocument, AgentCarrierStatus, isDocumentPreviewable, getDocumentMimeType, getDocumentIcon, normalizeRichText } from '../../../services/carrier.service';

@Component({
  selector: 'app-agent-carriers',
  templateUrl: './agent-carriers.component.html',
  styleUrls: ['./agent-carriers.component.css']
})
export class AgentCarriersComponent implements OnInit {
  activeTab = 'Life Insurance';

  // Labels/order match the CATEGORIES list in admin/carriers exactly, so a
  // carrier's category always maps to a tab an agent can actually find it under.
  readonly TABS: { label: string; category: string; icon: string }[] = [
    { label: 'Life Insurance', category: 'Life Insurance', icon: 'bi-heart-pulse-fill' },
    { label: 'Health Insurance', category: 'Health Insurance', icon: 'bi-hospital-fill' },
    { label: 'Medicare', category: 'Medicare', icon: 'bi-bandaid-fill' },
    { label: 'Supplemental Insurance', category: 'Supplemental Insurance', icon: 'bi-shield-fill-plus' },
    { label: 'Annuities', category: 'Annuities', icon: 'bi-piggy-bank-fill' }
  ];

  // Per-category carrier lists
  carriersByCategory: { [key: string]: Carrier[] } = {};
  // Agent's status map: carrierId -> AgentCarrierStatus
  myStatuses: { [carrierId: string]: AgentCarrierStatus } = {};

  statusFilter = '';
  searchTerm = '';

  private get allCarriers(): Carrier[] {
    const seen = new Map<string, Carrier>();
    Object.values(this.carriersByCategory).forEach(list => list.forEach(c => seen.set(c._id || c.name, c)));
    return [...seen.values()];
  }

  private statusBucket(carrier: Carrier): string {
    const st = this.getStatus(carrier)?.status;
    if (st === 'Appointed') return 'Appointed';
    if (st === 'Pending' || st === 'Requested') return 'Pending';
    return 'None';
  }

  countStatus(bucket: string): number { return this.allCarriers.filter(c => this.statusBucket(c) === bucket).length; }
  toggleStatus(bucket: string): void { this.statusFilter = this.statusFilter === bucket ? '' : bucket; }

  get visibleCarriers(): Carrier[] {
    const q = this.searchTerm.trim().toLowerCase();
    return (this.carriersByCategory[this.activeTab] || []).filter(c =>
      (!this.statusFilter || this.statusBucket(c) === this.statusFilter) &&
      (!q || c.name.toLowerCase().includes(q)));
  }

  loading = true;
  error = '';

  // Details modal
  showDetailsModal = false;
  selectedCarrier: Carrier | null = null;

  // Request-contract state
  requesting = false;
  requestSuccess = '';

  constructor(private carrierService: CarrierService) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    // Load all active carriers + my statuses in parallel
    let carriersLoaded = false;
    let statusesLoaded = false;

    const checkDone = () => {
      if (carriersLoaded && statusesLoaded) this.loading = false;
    };

    this.carrierService.getAllCarriers(true).subscribe({
      next: (carriers) => {
        for (const c of carriers) {
          c.contractingInstructions = normalizeRichText(c.contractingInstructions);
          c.whatToExpect = normalizeRichText(c.whatToExpect);
          c.notes = normalizeRichText(c.notes);
        }
        this.carriersByCategory = {};
        for (const tab of this.TABS) {
          this.carriersByCategory[tab.category] = carriers.filter(c =>
            c.category && c.category.includes(tab.category)
          );
        }
        carriersLoaded = true;
        checkDone();
      },
      error: () => { this.error = 'Failed to load carriers'; carriersLoaded = true; checkDone(); }
    });

    this.carrierService.getMyCarrierStatuses().subscribe({
      next: (statuses) => {
        this.myStatuses = {};
        for (const s of statuses) {
          const carrierId = typeof s.carrier === 'object' ? s.carrier._id : s.carrier;
          this.myStatuses[carrierId] = s;
        }
        statusesLoaded = true;
        checkDone();
      },
      error: () => { statusesLoaded = true; checkDone(); }
    });
  }

  getStatus(carrier: Carrier): AgentCarrierStatus | null {
    return carrier._id ? (this.myStatuses[carrier._id] || null) : null;
  }

  // Map raw status to a friendly label for the agent view
  statusLabel(status?: string): string {
    if (status === 'Appointed') return 'Appointed';
    if (status === 'Unappointed') return 'Unappointed';
    if (status === 'Pending' || status === 'Requested') return 'Pending / In Progress';
    return 'Not Set';
  }

  statusChipClass(status?: string): string {
    if (status === 'Appointed') return 'chip-success';
    if (status === 'Pending' || status === 'Requested') return 'chip-warning';
    return '';
  }

  statusBadgeClass(status?: string): string {
    if (status === 'Appointed') return 'bg-success';
    if (status === 'Unappointed') return 'bg-secondary';
    if (status === 'Pending' || status === 'Requested') return 'bg-warning text-dark';
    return 'bg-light text-muted border';
  }

  openDetails(carrier: Carrier): void {
    this.selectedCarrier = carrier;
    this.requestSuccess = '';
    this.error = '';
    this.showDetailsModal = true;
  }

  closeDetails(): void {
    this.showDetailsModal = false;
    this.selectedCarrier = null;
    this.requestSuccess = '';
  }

  // An agent can request a contract only when there is no existing status record
  canRequestContract(carrier: Carrier): boolean {
    return !this.getStatus(carrier);
  }

  requestContract(carrier: Carrier): void {
    if (!carrier._id || this.requesting) return;
    this.requesting = true;
    this.error = '';
    this.requestSuccess = '';
    this.carrierService.requestContract(carrier._id).subscribe({
      next: (res) => {
        this.requesting = false;
        this.requestSuccess = 'Contract request submitted. Your admin has been notified.';
        // Reflect the new status locally so the button hides immediately
        if (carrier._id && res.status) {
          this.myStatuses[carrier._id] = res.status;
        }
      },
      error: (err) => {
        this.requesting = false;
        this.error = err?.error?.message || 'Failed to submit contract request';
      }
    });
  }

  viewLevelGuide(carrier: Carrier): void {
    if (!carrier._id) return;
    this.openPdfBlob(this.carrierService.downloadLevelGuide(carrier._id));
  }

  viewDocument(carrier: Carrier, doc: CarrierDocument): void {
    if (!carrier._id || !doc._id) return;
    const fileName = doc.originalFileName || doc.name;
    this.openOrDownloadBlob(this.carrierService.downloadCarrierDocument(carrier._id, doc._id), fileName);
  }

  getDocumentIconClass(doc: CarrierDocument): string {
    return getDocumentIcon(doc.originalFileName || doc.name);
  }

  private openPdfBlob(source: Observable<Blob>): void {
    const win = window.open('', '_blank');
    source.subscribe({
      next: (blob) => {
        const typed = new Blob([blob], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(typed);
        if (win && !win.closed) {
          win.location.href = url;
        }
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      },
      error: () => { if (win && !win.closed) win.close(); this.error = 'Failed to open document'; }
    });
  }

  // Documents can be PDF, Word, or images. PDFs/images can be previewed
  // inline in a new tab; Word docs can't be rendered by the browser so
  // those are downloaded instead.
  private openOrDownloadBlob(source: Observable<Blob>, fileName: string): void {
    const type = getDocumentMimeType(fileName);
    if (isDocumentPreviewable(fileName)) {
      const win = window.open('', '_blank');
      source.subscribe({
        next: (blob) => {
          const typed = new Blob([blob], { type });
          const url = window.URL.createObjectURL(typed);
          if (win && !win.closed) win.location.href = url;
          setTimeout(() => window.URL.revokeObjectURL(url), 60000);
        },
        error: () => { if (win && !win.closed) win.close(); this.error = 'Failed to open document'; }
      });
    } else {
      source.subscribe({
        next: (blob) => {
          const typed = new Blob([blob], { type });
          const url = window.URL.createObjectURL(typed);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
          setTimeout(() => window.URL.revokeObjectURL(url), 60000);
        },
        error: () => { this.error = 'Failed to download document'; }
      });
    }
  }

  get currentCarriers(): Carrier[] {
    return this.carriersByCategory[this.activeTab] || [];
  }
}
