import { ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { BroadcastService, Broadcast } from '../../../services/broadcast.service';
import { environment } from '../../../../environments/environment';
import { broadcastQuillModules, broadcastQuillFormats, broadcastQuillValueGetter } from '../../../shared/broadcast-editor';
import { isEmptyRichText } from '../../../pipes/rich-text.pipe';

@Component({
  selector: 'app-broadcast-management',
  templateUrl: './broadcast-management.component.html',
  styleUrls: ['./broadcast-management.component.css', '../admin-shared.css']
})
export class BroadcastManagementComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  broadcasts: Broadcast[] = [];
  loading = false;
  page = 1;
  totalPages = 1;
  total = 0;

  // Form state
  showModal = false;
  editMode = false;
  saving = false;
  selectedBroadcast: Broadcast | null = null;

  formTitle = '';
  formMessage = '';
  formLink = '';
  formRoles: string[] = [];
  selectedImageFile: File | null = null;
  imagePreview: string | null = null;

  readonly quillModules = broadcastQuillModules;
  readonly quillFormats = broadcastQuillFormats;
  readonly quillValueGetter = broadcastQuillValueGetter;

  success = '';
  error = '';

  /** Quill yields '<p><br></p>' when empty; treat that and whitespace-only as empty. */
  get isFormMessageEmpty(): boolean {
    return isEmptyRichText(this.formMessage);
  }

  columns: DtColumn[] = [
    { key: 'title', label: 'Broadcast', locked: true, width: '260px' },
    { key: 'target', label: 'Target', value: (b: any) => this.getRoleLabel(b.targetRoles) },
    { key: 'sentCount', label: 'Sent to', type: 'number', align: 'end' },
    { key: 'emailsSent', label: 'Emails', type: 'number', align: 'end' },
    { key: 'status', label: 'Status', value: (b: any) => b.isActive ? 'Active' : 'Inactive' },
    { key: 'createdAt', label: 'Date', type: 'datetime' }
  ];
  get activeCount(): number { return this.broadcasts.filter(b => b.isActive).length; }
  get reached(): number { return this.broadcasts.reduce((a, b: any) => a + (b.sentCount || 0), 0); }
  get emailTotal(): number { return this.broadcasts.reduce((a, b: any) => a + (b.emailsSent || 0), 0); }

  bulkSetActive(rows: any[], active: boolean, clear: () => void): void {
    const targets = rows.filter(r => !!r.isActive !== active);
    if (!targets.length) { clear(); return; }
    forkJoin(targets.map(r => this.broadcastService.updateBroadcast(r._id, { isActive: active }))).subscribe({
      next: () => { targets.forEach(r => r.isActive = active); this.success = `${targets.length} broadcast${targets.length === 1 ? '' : 's'} ${active ? 'activated' : 'deactivated'}.`; clear(); setTimeout(() => this.success = '', 3000); },
      error: () => { this.error = 'Failed to update some broadcasts.'; this.loadBroadcasts(); }
    });
  }

  async bulkDelete(rows: any[], clear: () => void): Promise<void> {
    if (!rows.length) return;
    if (!(await this.confirmSvc.ask(`Delete ${rows.length} broadcast${rows.length === 1 ? '' : 's'}? This also removes all related notifications.`))) return;
    forkJoin(rows.map(r => this.broadcastService.deleteBroadcast(r._id))).subscribe({
      next: () => { this.success = `${rows.length} broadcast${rows.length === 1 ? '' : 's'} deleted.`; clear(); this.loadBroadcasts(); setTimeout(() => this.success = '', 3000); },
      error: () => { this.error = 'Failed to delete some broadcasts.'; this.loadBroadcasts(); }
    });
  }

  constructor(private broadcastService: BroadcastService) {}

  ngOnInit(): void {
    this.loadBroadcasts();
  }

  loadBroadcasts(): void {
    this.loading = true;
    this.broadcastService.getAdminBroadcasts(this.page).subscribe({
      next: (res: any) => {
        this.broadcasts = res?.broadcasts || res?.data?.broadcasts || [];
        const pagination = res?.pagination || res?.data?.pagination;
        this.totalPages = pagination?.pages || 1;
        this.total = pagination?.total || 0;
        this.loading = false;
      },
      error: () => {
        this.broadcasts = [];
        this.loading = false;
      }
    });
  }

  // === Modal Management ===

  openCreateModal(): void {
    this.editMode = false;
    this.selectedBroadcast = null;
    this.formTitle = '';
    this.formMessage = '';
    this.formLink = '';
    this.formRoles = [];
    this.selectedImageFile = null;
    this.imagePreview = null;
    this.error = '';
    this.showModal = true;
  }

  openEditModal(broadcast: Broadcast): void {
    this.editMode = true;
    this.selectedBroadcast = broadcast;
    this.formTitle = broadcast.title;
    this.formMessage = broadcast.message;
    this.formLink = broadcast.link || '';
    this.formRoles = [...(broadcast.targetRoles || [])];
    this.selectedImageFile = null;
    this.imagePreview = broadcast.image ? this.getImageUrl(broadcast.image) : null;
    this.error = '';
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.selectedBroadcast = null;
    this.selectedImageFile = null;
    this.imagePreview = null;
  }

  toggleRole(role: string): void {
    const idx = this.formRoles.indexOf(role);
    if (idx >= 0) this.formRoles.splice(idx, 1);
    else this.formRoles.push(role);
  }

  hasRole(role: string): boolean {
    return this.formRoles.includes(role);
  }

  // === CRUD Operations ===

  saveBroadcast(): void {
    if (!this.formTitle.trim() || this.isFormMessageEmpty) {
      this.error = 'Title and message are required.';
      return;
    }
    this.saving = true;
    this.error = '';

    const data: any = {
      title: this.formTitle.trim(),
      message: this.formMessage.trim(),
      link: this.formLink.trim() || null,
      targetRoles: this.formRoles.length > 0 ? this.formRoles : []
    };

    if (this.editMode && this.selectedBroadcast) {
      this.broadcastService.updateBroadcast(this.selectedBroadcast._id, data).subscribe({
        next: () => {
          this.uploadImageIfSelected(this.selectedBroadcast!._id, () => {
            this.success = 'Broadcast updated.';
            this.saving = false;
            this.closeModal();
            this.loadBroadcasts();
            setTimeout(() => this.success = '', 3000);
          });
        },
        error: (err: any) => {
          this.error = err.error?.message || 'Failed to update broadcast.';
          this.saving = false;
        }
      });
    } else {
      this.broadcastService.createBroadcast(data).subscribe({
        next: (res: any) => {
          const newId = res?.broadcast?._id || res?.data?.broadcast?._id;
          this.uploadImageIfSelected(newId, () => {
            // Emit socket notification AFTER image upload completes so the popup
            // shows the full broadcast including any attached image and link.
            this.broadcastService.notifyBroadcast(newId).subscribe();
            this.success = res?.message || res?.data?.message || 'Broadcast sent!';
            this.saving = false;
            this.closeModal();
            this.loadBroadcasts();
            setTimeout(() => this.success = '', 5000);
          });
        },
        error: (err: any) => {
          this.error = err.error?.message || 'Failed to send broadcast.';
          this.saving = false;
        }
      });
    }
  }

  async deleteBroadcast(broadcast: Broadcast): Promise<void> {
    if (!(await this.confirmSvc.ask(`Delete broadcast "${broadcast.title}"? This will also remove all related notifications.`))) return;
    this.broadcastService.deleteBroadcast(broadcast._id).subscribe({
      next: () => {
        this.success = 'Broadcast deleted.';
        this.loadBroadcasts();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err: any) => {
        this.error = err.error?.message || 'Failed to delete broadcast.';
      }
    });
  }

  toggleActive(broadcast: Broadcast): void {
    this.broadcastService.updateBroadcast(broadcast._id, { isActive: !broadcast.isActive }).subscribe({
      next: () => {
        broadcast.isActive = !broadcast.isActive;
        this.success = broadcast.isActive ? 'Broadcast activated.' : 'Broadcast deactivated.';
        setTimeout(() => this.success = '', 3000);
      }
    });
  }

  async resend(broadcast: Broadcast): Promise<void> {
    if (!(await this.confirmSvc.ask('Resend this broadcast to users who haven\'t received it yet?'))) return;
    this.broadcastService.resendBroadcast(broadcast._id).subscribe({
      next: (res: any) => {
        this.success = res?.message || res?.data?.message || 'Resent!';
        this.loadBroadcasts();
        setTimeout(() => this.success = '', 5000);
      },
      error: (err: any) => {
        this.error = err.error?.message || 'Failed to resend.';
      }
    });
  }

  getRoleLabel(roles: string[]): string {
    if (!roles || roles.length === 0) return 'All Users';
    return roles.map(r => r.charAt(0).toUpperCase() + r.slice(1) + 's').join(', ');
  }

  prevPage(): void {
    if (this.page > 1) { this.page--; this.loadBroadcasts(); }
  }

  nextPage(): void {
    if (this.page < this.totalPages) { this.page++; this.loadBroadcasts(); }
  }

  // === Image Handling ===

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        this.error = 'Only image files are allowed.';
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.error = 'Image must be under 5MB.';
        return;
      }
      this.selectedImageFile = file;
      const reader = new FileReader();
      reader.onload = () => this.imagePreview = reader.result as string;
      reader.readAsDataURL(file);
    }
  }

  async removeImage(broadcast: Broadcast): Promise<void> {
    if (!(await this.confirmSvc.ask('Remove the image from this broadcast?'))) return;
    this.broadcastService.removeBroadcastImage(broadcast._id).subscribe({
      next: () => {
        this.imagePreview = null;
        broadcast.image = undefined;
        this.success = 'Image removed.';
        this.loadBroadcasts();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => {
        this.error = 'Failed to remove image.';
      }
    });
  }

  private uploadImageIfSelected(broadcastId: string, callback: () => void): void {
    if (!this.selectedImageFile) {
      callback();
      return;
    }
    this.broadcastService.uploadBroadcastImage(broadcastId, this.selectedImageFile).subscribe({
      next: () => callback(),
      error: () => {
        this.error = 'Broadcast saved but image upload failed.';
        callback();
      }
    });
  }

  getImageUrl(imagePath: string): string {
    if (!imagePath) return '';
    if (imagePath.startsWith('http')) return imagePath;
    return `${environment.assetBase}${imagePath}`;
  }
}
