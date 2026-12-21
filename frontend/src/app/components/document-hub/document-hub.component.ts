import { ConfirmService } from '../../ui/feedback.service';
import { getAppTimezone } from '../../services/timezone.service';
import { DtColumn } from '../../ui/data-table/data-table.component';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DocumentHubService, DocFolder, DocHubFile, DocRequest, DocRequestResponse } from '../../services/document-hub.service';
import { AuthService } from '../../services/auth.service';
import { AdminService } from '../../services/admin.service';
import { User } from '../../models/user.model';
import { firstValueFrom, Observable } from 'rxjs';

@Component({
  selector: 'app-document-hub',
  templateUrl: './document-hub.component.html',
  styleUrls: ['./document-hub.component.css']
})
export class DocumentHubComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  isAdmin = false;
  loading = true;
  error = '';
  success = '';
  activeSection: 'library' | 'requests' = 'library';

  // Folder tree
  allFolders: DocFolder[] = [];
  currentFolderId: string | null = null;
  breadcrumb: DocFolder[] = [];

  // Files in current folder
  files: DocHubFile[] = [];
  filesLoading = false;

  // Subfolders in current view
  get subfolders(): DocFolder[] {
    return this.allFolders.filter(f => {
      const parentId = f.parent ? String(f.parent) : null;
      return parentId === this.currentFolderId && f.isActive !== false;
    });
  }

  // Search
  searchQuery = '';

  // Admin: Create/edit folder modal
  showFolderForm = false;
  editingFolder: Partial<DocFolder> = {};
  folderEditMode = false;
  folderSaving = false;

  // Flat list of folder paths for dropdowns
  get folderPathOptions(): { _id: string; path: string }[] {
    const folderMap = new Map(this.allFolders.map(f => [String(f._id), f]));
    const getPath = (folderId: string): string => {
      const parts: string[] = [];
      let current: string | null = folderId;
      while (current) {
        const folder = folderMap.get(current);
        if (!folder) break;
        parts.unshift(folder.name);
        current = folder.parent ? String(folder.parent) : null;
      }
      return parts.join(' / ');
    };
    return this.allFolders
      .filter(f => f.isActive !== false && f._id)
      .map(f => ({ _id: String(f._id), path: getPath(String(f._id)) }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  // Admin: Upload files
  showUploadForm = false;
  uploadFiles: File[] = [];
  uploadName = '';
  uploadDescription = '';
  uploadNotes = '';
  uploadVisibility: 'all' | 'admin' | 'restricted' = 'all';
  uploadRestrictedTo: string[] = [];
  uploading = false;

  // Admin: Edit file
  showFileEditForm = false;
  editingFile: Partial<DocHubFile> = {};
  editRestrictedTo: string[] = [];
  fileEditSaving = false;

  // Document requests
  requests: DocRequest[] = [];
  showRequestForm = false;
  requestForm = { title: '', description: '', dueDate: '', requestedFrom: [] as string[], saveToFolder: null as string | null };
  requestSaving = false;
  agents: User[] = [];
  agentSearch = '';

  // Agent: respond to request
  respondingRequestId = '';
  responseFile: File | null = null;
  responseNotes = '';

  // Admin: review response modal
  showReviewModal = false;
  reviewRequestId = '';
  reviewAgentId = '';
  reviewAgentName = '';
  reviewStatus: 'approved' | 'rejected' = 'approved';
  reviewNotes = '';
  reviewSaving = false;

  constructor(
    private docHubService: DocumentHubService,
    private authService: AuthService,
    private adminService: AdminService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const user = this.authService.getCurrentUser();
    this.isAdmin = user?.role === 'admin';
    // Allow deep-linking straight to the requests section (e.g. from a
    // document-request notification: /document-hub?section=requests).
    this.activeSection = this.route.snapshot.queryParamMap.get('section') === 'requests'
      ? 'requests'
      : 'library';
    this.loadFolders();
    this.loadFiles();
    this.loadRequests();
    if (this.isAdmin) {
      this.adminService.getAllAgents().subscribe({
        next: (res: any) => this.agents = res.users || res || [],
        error: () => {}
      });
    }
  }

  // --- Navigation ---
  loadFolders(): void {
    this.error = '';
    this.docHubService.getFolders(this.isAdmin).subscribe({
      next: (folders) => { this.allFolders = folders; this.loading = false; },
      error: () => { this.error = 'Failed to load folders'; this.loading = false; }
    });
  }

  loadFiles(): void {
    this.filesLoading = true;
    this.error = '';
    const search = this.searchQuery.trim() || undefined;
    this.docHubService.getFiles(this.currentFolderId, search).subscribe({
      next: (files) => { this.files = files; this.filesLoading = false; },
      error: () => { this.filesLoading = false; }
    });
  }

  navigateToFolder(folderId: string | null): void {
    this.currentFolderId = folderId ? String(folderId) : null;
    this.searchQuery = '';
    this.buildBreadcrumb();
    this.loadFiles();
  }

  buildBreadcrumb(): void {
    this.breadcrumb = [];
    let current = this.currentFolderId;
    const folderMap = new Map(this.allFolders.map(f => [String(f._id), f]));
    while (current) {
      const folder = folderMap.get(current);
      if (!folder) break;
      this.breadcrumb.unshift(folder);
      current = folder.parent ? String(folder.parent) : null;
    }
  }

  onSearch(): void {
    this.loadFiles();
  }

  switchSection(section: 'library' | 'requests'): void {
    this.activeSection = section;
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.loadFiles();
  }

  // --- File actions ---
  // Map a filename to a MIME type so the browser knows how to render it. The
  // server's Content-Type can be missing/wrong for streamed files, which makes
  // a new tab try to parse a PDF as XML ("Start tag expected"). Re-typing the
  // blob on the client guarantees correct inline rendering.
  private readonly EXT_MIME: { [ext: string]: string } = {
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', txt: 'text/plain', csv: 'text/csv',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip'
  };

  private mimeFromName(fileName: string): string {
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    return this.EXT_MIME[ext] || 'application/octet-stream';
  }

  // Open a file blob in a new tab. The tab is opened SYNCHRONOUSLY on the click
  // (before the async download) so it isn't killed by the popup blocker; once
  // the blob arrives we point the tab at a correctly-typed blob URL. If the
  // popup was blocked, we fall back to downloading the file.
  private openBlobInNewTab(source: Observable<Blob>, fileName: string, errorMsg: string): void {
    const win = window.open('', '_blank');
    source.subscribe({
      next: (blob) => {
        // Re-wrap with the right MIME type so the browser renders (not XML-parses) it.
        const typed = blob.type && blob.type !== 'application/octet-stream'
          ? blob
          : new Blob([blob], { type: this.mimeFromName(fileName) });
        const url = window.URL.createObjectURL(typed);
        if (win && !win.closed) {
          win.location.href = url;
        } else {
          this.triggerDownload(typed, fileName);
        }
        // Revoke later so the new tab has time to load the blob.
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      },
      error: () => { if (win && !win.closed) win.close(); this.error = errorMsg; }
    });
  }

  private triggerDownload(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'document';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }

  openFile(file: DocHubFile): void {
    this.openBlobInNewTab(this.docHubService.downloadFile(file._id!), file.originalFileName, 'Failed to open file');
  }

  downloadFile(file: DocHubFile): void {
    this.docHubService.downloadFile(file._id!).subscribe({
      next: (blob) => this.triggerDownload(blob, file.originalFileName),
      error: () => { this.error = 'Failed to download file'; }
    });
  }

  async deleteFile(file: DocHubFile): Promise<void> {
    if (!(await this.confirmSvc.ask(`Delete "${file.name}"? This cannot be undone.`))) return;
    this.docHubService.deleteFile(file._id!).subscribe({
      next: () => {
        this.success = 'File deleted';
        this.loadFiles();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.error = 'Failed to delete file'; }
    });
  }

  openFileEdit(file: DocHubFile): void {
    this.editingFile = { ...file, folder: file.folder?._id || file.folder || null };
    this.editRestrictedTo = (file.restrictedTo || []).map((u: any) => u._id || u);
    this.showFileEditForm = true;
  }

  saveFileEdit(): void {
    if (!this.editingFile._id) return;
    this.fileEditSaving = true;
    const payload: any = { ...this.editingFile };
    if (payload.visibility === 'restricted') {
      payload.restrictedTo = this.editRestrictedTo;
    } else {
      payload.restrictedTo = [];
    }
    this.docHubService.updateFile(this.editingFile._id, payload).subscribe({
      next: () => {
        this.success = 'File updated';
        this.showFileEditForm = false;
        this.fileEditSaving = false;
        this.loadFiles();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.fileEditSaving = false; this.error = 'Failed to update file'; }
    });
  }

  // --- Admin: Folder CRUD ---
  openNewFolder(): void {
    const nextOrder = this.subfolders.length;
    this.editingFolder = { name: '', description: '', parent: this.currentFolderId, sortOrder: nextOrder, visibility: 'all' };
    this.folderEditMode = false;
    this.showFolderForm = true;
  }

  openEditFolder(folder: DocFolder): void {
    this.editingFolder = { ...folder };
    this.folderEditMode = true;
    this.showFolderForm = true;
  }

  saveFolder(): void {
    if (!this.editingFolder.name?.trim()) { this.error = 'Folder name is required'; return; }
    this.folderSaving = true;
    const obs = this.folderEditMode && this.editingFolder._id
      ? this.docHubService.updateFolder(this.editingFolder._id, this.editingFolder)
      : this.docHubService.createFolder(this.editingFolder);
    obs.subscribe({
      next: () => {
        this.success = `Folder ${this.folderEditMode ? 'updated' : 'created'}`;
        this.showFolderForm = false;
        this.folderSaving = false;
        this.loadFolders();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err: any) => { this.folderSaving = false; this.error = err.error?.message || 'Failed to save folder'; }
    });
  }

  async deleteFolder(folder: DocFolder): Promise<void> {
    if (!(await this.confirmSvc.ask(`Delete folder "${folder.name}"? Contents will be moved to the parent folder.`))) return;
    this.docHubService.deleteFolder(folder._id!).subscribe({
      next: () => {
        this.success = 'Folder deleted';
        this.loadFolders();
        this.loadFiles();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.error = 'Failed to delete folder'; }
    });
  }

  // --- Admin: Upload ---
  openUploadForm(): void {
    this.uploadFiles = [];
    this.uploadName = '';
    this.uploadDescription = '';
    this.uploadNotes = '';
    this.uploadVisibility = 'all';
    this.uploadRestrictedTo = [];
    this.showUploadForm = true;
  }

  onUploadFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.uploadFiles = Array.from(input.files);
    }
  }

  submitUpload(): void {
    if (this.uploadFiles.length === 0) { this.error = 'Select at least one file'; return; }
    if (this.uploadVisibility === 'restricted' && this.uploadRestrictedTo.length === 0) {
      this.error = 'Select at least one agent for restricted visibility';
      return;
    }
    this.uploading = true;
    const formData = new FormData();
    this.uploadFiles.forEach(f => formData.append('files', f));
    if (this.currentFolderId) formData.append('folder', this.currentFolderId);
    if (this.uploadName) formData.append('name', this.uploadName);
    formData.append('description', this.uploadDescription);
    formData.append('notes', this.uploadNotes);
    formData.append('visibility', this.uploadVisibility);
    if (this.uploadVisibility === 'restricted' && this.uploadRestrictedTo.length > 0) {
      formData.append('restrictedTo', JSON.stringify(this.uploadRestrictedTo));
    }

    this.docHubService.uploadFiles(formData).subscribe({
      next: (res: any) => {
        this.success = res.message || 'Files uploaded';
        this.showUploadForm = false;
        this.uploading = false;
        this.loadFiles();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.uploading = false; this.error = 'Failed to upload files'; }
    });
  }

  // --- Document Requests ---
  loadRequests(): void {
    this.error = '';
    this.docHubService.getRequests().subscribe({
      next: (r) => this.requests = r,
      error: () => {}
    });
  }

  openRequestForm(): void {
    this.requestForm = { title: '', description: '', dueDate: '', requestedFrom: [], saveToFolder: this.currentFolderId };
    this.agentSearch = '';
    this.showRequestForm = true;
  }

  selectAllAgents(): void {
    if (this.requestForm.requestedFrom.length === this.filteredAgents.length) {
      this.requestForm.requestedFrom = [];
    } else {
      this.requestForm.requestedFrom = this.filteredAgents.map(a => a._id);
    }
  }

  get allFilteredSelected(): boolean {
    return this.filteredAgents.length > 0 && this.filteredAgents.every(a => this.requestForm.requestedFrom.includes(a._id));
  }

  get filteredAgents(): User[] {
    if (!this.agentSearch.trim()) return this.agents;
    const q = this.agentSearch.toLowerCase();
    return this.agents.filter(a => a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q));
  }

  toggleAgentSelection(agentId: string): void {
    const idx = this.requestForm.requestedFrom.indexOf(agentId);
    if (idx >= 0) this.requestForm.requestedFrom.splice(idx, 1);
    else this.requestForm.requestedFrom.push(agentId);
  }

  isAgentSelected(agentId: string): boolean {
    return this.requestForm.requestedFrom.includes(agentId);
  }

  submitRequest(): void {
    if (!this.requestForm.title.trim()) { this.error = 'Title is required'; return; }
    if (this.requestForm.requestedFrom.length === 0) { this.error = 'Select at least one agent'; return; }
    if (this.requestForm.dueDate) {
      const due = new Date(this.requestForm.dueDate);
      due.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (due < today) {
        this.error = 'Due date cannot be in the past';
        return;
      }
    }
    this.requestSaving = true;
    this.docHubService.createRequest(this.requestForm).subscribe({
      next: () => {
        this.success = 'Document request sent';
        this.showRequestForm = false;
        this.requestSaving = false;
        this.loadRequests();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.requestSaving = false; this.error = 'Failed to create request'; }
    });
  }

  async deleteRequest(req: DocRequest): Promise<void> {
    if (!(await this.confirmSvc.ask(`Remove request "${req.title}"?`))) return;
    this.docHubService.deleteRequest(req._id!).subscribe({
      next: () => { this.success = 'Request removed'; this.loadRequests(); setTimeout(() => this.success = '', 3000); },
      error: () => { this.error = 'Failed to remove request'; }
    });
  }

  // Agent: respond to request
  startRespond(requestId: string): void {
    this.respondingRequestId = requestId;
    this.responseFile = null;
    this.responseNotes = '';
  }

  onResponseFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) this.responseFile = input.files[0];
  }

  submitResponse(requestId: string): void {
    if (!this.responseFile) { this.error = 'Select a file'; return; }
    this.docHubService.respondToRequest(requestId, this.responseFile, this.responseNotes).subscribe({
      next: () => {
        this.success = 'Document submitted';
        this.respondingRequestId = '';
        this.responseFile = null;
        this.responseNotes = '';
        this.loadRequests();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => { this.error = 'Failed to submit document'; }
    });
  }

  // Admin: review a response
  openReviewModal(req: DocRequest, resp: any, status: 'approved' | 'rejected'): void {
    this.reviewRequestId = String(req._id || '');
    this.reviewAgentId = String(resp.agent?._id || resp.agent || '');
    this.reviewAgentName = String(resp.agent?.name || 'Agent');
    this.reviewStatus = status;
    this.reviewNotes = '';
    this.showReviewModal = true;
  }

  closeReviewModal(): void {
    this.showReviewModal = false;
    this.reviewRequestId = '';
    this.reviewAgentId = '';
    this.reviewAgentName = '';
    this.reviewNotes = '';
    this.reviewSaving = false;
  }

  submitReview(): void {
    if (!this.reviewRequestId || !this.reviewAgentId) {
      this.error = 'Invalid response target';
      return;
    }
    this.reviewSaving = true;
    this.docHubService.reviewResponse(this.reviewRequestId, this.reviewAgentId, this.reviewStatus, this.reviewNotes).subscribe({
      next: () => {
        this.success = `Response ${this.reviewStatus}`;
        this.closeReviewModal();
        this.loadRequests();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err: any) => {
        this.reviewSaving = false;
        this.error = err.error?.message || 'Failed to review response';
      }
    });
  }

  downloadResponse(requestId: string, agentId: string, fileName: string): void {
    this.docHubService.downloadResponse(requestId, agentId).subscribe({
      next: (blob) => this.triggerDownload(blob, fileName),
      error: () => { this.error = 'Failed to download'; }
    });
  }

  getMyResponse(req: DocRequest): DocRequestResponse | null {
    if (!req.responses || req.responses.length === 0) {
      return null;
    }
    return req.responses[0] || null;
  }

  canViewUploadedFile(resp: DocRequestResponse | null): boolean {
    return !!(resp?.filePath && resp.agent);
  }

  viewUploadedFile(requestId: string, agentId: string, fileName: string): void {
    this.openBlobInNewTab(this.docHubService.downloadResponse(requestId, agentId), fileName, 'Failed to open uploaded file');
  }

  // --- Drag & Drop ---
  async dropFolder(event: CdkDragDrop<any[]>): Promise<void> {
    if (event.previousIndex === event.currentIndex) return;
    const folders = this.subfolders;
    moveItemInArray(folders, event.previousIndex, event.currentIndex);
    const updates: Array<Promise<any>> = [];
    folders.forEach((folder, index) => {
      folder.sortOrder = index;
      updates.push(
        firstValueFrom(this.docHubService.updateFolder(folder._id!, { sortOrder: index } as any))
      );
    });
    try {
      await Promise.all(updates);
      this.success = 'Folders reordered successfully!';
      setTimeout(() => this.success = '', 3000);
    } catch {
      this.error = 'Failed to reorder folders.';
      setTimeout(() => this.error = '', 5000);
      this.loadFolders();
    }
  }

  layout: 'list' | 'grid' = (localStorage.getItem('rhp.vault.layout') as any) === 'grid' ? 'grid' : 'list';
  selectedFile: any = null;
  responseColumns: DtColumn[] = [
    { key: 'agent', label: 'Agent', value: (r: any) => r.agent?.name || '' },
    { key: 'status', label: 'Status', value: (r: any) => r.status },
    { key: 'file', label: 'File', value: (r: any) => r.originalFileName || '' },
    { key: 'submittedAt', label: 'Submitted', type: 'date' }
  ];
  get fileColumns(): DtColumn[] {
    return [
      { key: 'name', label: 'Name', locked: true, value: (f: any) => f.name + ' ' + (f.originalFileName || '') },
      { key: 'size', label: 'Size', type: 'number', value: (f: any) => f.fileSize || 0, align: 'start' },
      { key: 'uploaded', label: 'Uploaded', type: 'date', value: (f: any) => f.createdAt },
      ...(this.isAdmin ? [{ key: 'visibility', label: 'Visibility', value: (f: any) => f.visibility } as DtColumn] : [])
    ];
  }
  setLayout(l: 'list' | 'grid'): void { this.layout = l; try { localStorage.setItem('rhp.vault.layout', l); } catch { /* storage unavailable */ } }

  async reorderFiles(next: any[]): Promise<void> {
    this.files = next as any;
    const updates: Array<Promise<any>> = [];
    this.files.forEach((file, index) => {
      (file as any).sortOrder = index;
      updates.push(firstValueFrom(this.docHubService.updateFile(file._id!, { sortOrder: index } as any)));
    });
    try {
      await Promise.all(updates);
      this.success = 'Files reordered successfully!';
      setTimeout(() => this.success = '', 3000);
    } catch {
      this.error = 'Failed to reorder files.';
      setTimeout(() => this.error = '', 5000);
      this.loadFiles();
    }
  }

  async dropFile(event: CdkDragDrop<any[]>): Promise<void> {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(this.files, event.previousIndex, event.currentIndex);
    const updates: Array<Promise<any>> = [];
    this.files.forEach((file, index) => {
      (file as any).sortOrder = index;
      updates.push(
        firstValueFrom(this.docHubService.updateFile(file._id!, { sortOrder: index } as any))
      );
    });
    try {
      await Promise.all(updates);
      this.success = 'Files reordered successfully!';
      setTimeout(() => this.success = '', 3000);
    } catch {
      this.error = 'Failed to reorder files.';
      setTimeout(() => this.error = '', 5000);
      this.loadFiles();
    }
  }

  get totalFiles(): number {
    return this.files.length;
  }

  get totalSubfolders(): number {
    return this.subfolders.length;
  }

  get pendingRequestCount(): number {
    return this.requests.filter(req =>
      (req.responses || []).some((resp: any) => resp.status === 'pending' || resp.status === 'submitted')
    ).length;
  }

  get overdueRequestCount(): number {
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    return this.requests.filter(r => !!r.dueDate && new Date(r.dueDate) < now).length;
  }

  isOverdue(dueDate?: string): boolean {
    if (!dueDate) return false;
    const due = new Date(dueDate);
    due.setHours(23, 59, 59, 999);
    return due < new Date();
  }

  getRequestStatusChip(status: string): string {
    const m: any = { pending: 'chip-warning', submitted: 'chip-info', approved: 'chip-success', rejected: 'chip-danger' };
    return m[status] || '';
  }

  getRequestStatusBadge(status: string): string {
    const m: any = { pending: 'bg-warning text-dark', submitted: 'bg-info', approved: 'bg-success', rejected: 'bg-danger' };
    return m[status] || 'bg-secondary';
  }

  formatDate(d: any): string {
    if (!d) return '';
    return new Date(d).toLocaleDateString('en-US', { timeZone: getAppTimezone() });
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  getFileIcon(mimeType: string): string {
    if (!mimeType) return 'bi-file-earmark';
    if (mimeType.includes('pdf')) return 'bi-file-earmark-pdf-fill text-danger';
    if (mimeType.includes('image')) return 'bi-file-earmark-image-fill text-primary';
    if (mimeType.includes('word') || mimeType.includes('doc')) return 'bi-file-earmark-word-fill text-primary';
    if (mimeType.includes('sheet') || mimeType.includes('excel') || mimeType.includes('csv')) return 'bi-file-earmark-excel-fill text-success';
    if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'bi-file-earmark-slides-fill text-warning';
    return 'bi-file-earmark-fill';
  }
}
