import { Component, HostListener, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TrainingService } from '../../services/training.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-training',
  templateUrl: './training.component.html',
  styleUrls: ['./training.component.css']
})
export class TrainingComponent implements OnInit {
  materials: any[] = [];
  filteredMaterials: any[] = [];
  loading = false;
  error = '';
  
  selectedCategory = 'all';
  selectedType = 'all';
  selectedFolder = 'all';
  searchTerm = '';

  categories: string[] = [];
  types = ['all', 'video', 'youtube', 'loom', 'document', 'link', 'article', 'other'];

  // Folders
  folders: any[] = [];
  currentFolder: any = null;
  currentSubfolders: any[] = [];
  breadcrumbs: any[] = [];

  // Video player modal
  activePlayer: any = null;
  playerUrl: SafeResourceUrl | null = null;
  // Tracks whether we pushed a history entry for the open player, so the
  // browser Back button closes the modal instead of leaving the page.
  private playerHistoryPushed = false;

  // Card descriptions are clamped to 3 lines by default; track which ones are expanded.
  private expandedDescriptionIds = new Set<string>();

  constructor(
    private trainingService: TrainingService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.loadFolders();
    this.loadMaterials();
  }

  loadFolders(): void {
    this.trainingService.getFolders().subscribe({
      next: (response: any) => {
        this.folders = response.folders || [];
      },
      error: () => {}
    });
  }

  getRootFolders(): any[] {
    return this.folders.filter(f => !f.parent);
  }

  getSubfolders(parentId: string): any[] {
    return this.folders.filter(f => {
      const pid = f.parent?._id || f.parent;
      return pid === parentId;
    });
  }

  navigateToFolder(folder: any): void {
    this.currentFolder = folder;
    this.currentSubfolders = this.getSubfolders(folder._id);
    this.buildBreadcrumbs();
    this.selectedFolder = folder._id;
    this.applyFilters();
  }

  navigateToRoot(): void {
    this.currentFolder = null;
    this.currentSubfolders = [];
    this.breadcrumbs = [];
    this.selectedFolder = 'all';
    this.applyFilters();
  }

  buildBreadcrumbs(): void {
    this.breadcrumbs = [];
    let current = this.currentFolder;
    while (current) {
      this.breadcrumbs.unshift(current);
      const parentId = current.parent?._id || current.parent;
      current = parentId ? this.folders.find(f => f._id === parentId) : null;
    }
  }

  navigateToBreadcrumb(folder: any): void {
    this.navigateToFolder(folder);
  }

  loadMaterials(): void {
    this.loading = true;
    this.error = '';
    
    this.trainingService.getMaterials({ limit: 1000 }).subscribe({
      next: (response: any) => {
        this.materials = (response.materials || []).sort((a: any, b: any) => 
          (a.order || 0) - (b.order || 0)
        );
        this.extractCategories();
        this.applyFilters();
        this.loading = false;
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to load training materials';
        this.loading = false;
      }
    });
  }

  extractCategories(): void {
    const categorySet = new Set(this.materials.map(m => m.category).filter(c => c));
    this.categories = ['all', ...Array.from(categorySet)];
  }

  applyFilters(): void {
    this.filteredMaterials = this.materials.filter(material => {
      const matchesCategory = this.selectedCategory === 'all' || material.category === this.selectedCategory;
      const matchesType = this.selectedType === 'all' || material.type === this.selectedType;
      const matchesSearch = !this.searchTerm || 
        material.title?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        material.description?.toLowerCase().includes(this.searchTerm.toLowerCase());
      const matchesFolder = this.selectedFolder === 'all' ||
        (this.selectedFolder === 'none' && !material.folder) ||
        (material.folder?._id === this.selectedFolder || material.folder === this.selectedFolder);
      
      return matchesCategory && matchesType && matchesSearch && matchesFolder;
    });
  }

  onFilterChange(): void {
    this.applyFilters();
  }

  isDescriptionExpanded(material: any): boolean {
    return this.expandedDescriptionIds.has(material._id);
  }

  toggleDescription(material: any): void {
    if (this.expandedDescriptionIds.has(material._id)) {
      this.expandedDescriptionIds.delete(material._id);
    } else {
      this.expandedDescriptionIds.add(material._id);
    }
  }

  /** True when browsing the unfiltered root (no folder open, no active search/filter). */
  get isBrowsingRoot(): boolean {
    return !this.currentFolder && this.selectedFolder === 'all' &&
      !this.searchTerm && this.selectedCategory === 'all' && this.selectedType === 'all';
  }

  /** Materials to display: unfoldered ones at the bare root, otherwise the active filter/folder scope. */
  getDisplayMaterials(): any[] {
    if (this.isBrowsingRoot) {
      return this.filteredMaterials.filter(m => !m.folder);
    }
    return this.filteredMaterials;
  }

  // ── Learning-library helpers ──
  private readonly recentKey = 'rhp.training.recent';
  recentIds: string[] = (() => { try { return JSON.parse(localStorage.getItem('rhp.training.recent') || '[]'); } catch { return []; } })();

  trackView(material: any): void {
    this.recentIds = [material._id, ...this.recentIds.filter(id => id !== material._id)].slice(0, 12);
    try { localStorage.setItem(this.recentKey, JSON.stringify(this.recentIds)); } catch { /* storage unavailable */ }
  }

  get recentMaterials(): any[] {
    return this.recentIds.map(id => this.materials.find(m => m._id === id)).filter(m => !!m).slice(0, 6);
  }

  get newestMaterials(): any[] {
    const seen = new Set(this.recentMaterials.map(m => m._id));
    return [...this.materials].filter(m => m.createdAt && !seen.has(m._id))
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 6);
  }

  /** True when a library home (continue / new rows) should show. */
  get showHome(): boolean { return this.isBrowsingRoot && !this.loading && !this.error && this.materials.length > 0; }

  get presentTypes(): string[] {
    const set = new Set(this.materials.map(m => m.type).filter(t => !!t));
    return this.types.filter(t => t !== 'all' && set.has(t));
  }

  folderCount(folder: any): number {
    return this.materials.filter(m => (m.folder?._id || m.folder) === folder._id).length;
  }

  isFolderOpen(folder: any): boolean { return this.breadcrumbs.some(b => b._id === folder._id); }

  get hasActiveFilters(): boolean { return !!this.searchTerm || this.selectedCategory !== 'all' || this.selectedType !== 'all'; }

  clearFilters(): void { this.searchTerm = ''; this.selectedCategory = 'all'; this.selectedType = 'all'; this.onFilterChange(); }

  openPlayer(material: any): void {
    this.trackView(material);
    this.activePlayer = material;
    this.playerUrl = this.resolveEmbedUrl(material.url);

    // Push a history entry so the browser Back button closes the modal
    // (via popstate below) instead of navigating away from the page.
    if (!this.playerHistoryPushed) {
      history.pushState({ trainingPlayer: true }, '');
      this.playerHistoryPushed = true;
    }
  }

  closePlayer(): void {
    if (this.playerHistoryPushed) {
      // Undo the history entry pushed in openPlayer; onPopState will clear
      // activePlayer/playerUrl once the browser processes it.
      this.playerHistoryPushed = false;
      history.back();
      return;
    }
    this.activePlayer = null;
    this.playerUrl = null;
  }

  @HostListener('window:popstate')
  onPopState(): void {
    if (this.activePlayer) {
      this.playerHistoryPushed = false;
      this.activePlayer = null;
      this.playerUrl = null;
    }
  }

  resolveEmbedUrl(url: string): SafeResourceUrl {
    let embedUrl = url;
    // YouTube: watch or short URL
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (ytMatch) {
      embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`;
    } else {
      // Loom share URL
      const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
      if (loomMatch) {
        embedUrl = `https://www.loom.com/embed/${loomMatch[1]}`;
      } else {
        // Vimeo
        const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
        if (vimeoMatch) {
          embedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
        }
        // Any other URL: use as-is in the iframe
      }
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
  }

  isEmbeddable(material: any): boolean {
    const url: string = material.url || '';
    // Only embed known video platforms that support iframe embedding
    if (['youtube', 'loom'].includes(material.type)) return true;
    if (material.type === 'video' && /youtube\.com|youtu\.be|loom\.com|vimeo\.com/.test(url)) return true;
    // Auto-detect video platforms even if type is 'link'
    if (/youtube\.com|youtu\.be|loom\.com|vimeo\.com/.test(url)) return true;
    // Documents, plain links, articles, PDFs should open in new tab — not in iframe
    return false;
  }

  getTypeIcon(type: string): string {
    const icons: any = {
      'video': 'bi-camera-video-fill',
      'youtube': 'bi-youtube',
      'loom': 'bi-play-circle-fill',
      'document': 'bi-file-earmark-text-fill',
      'link': 'bi-link-45deg',
      'article': 'bi-file-text-fill',
      'other': 'bi-file-earmark'
    };
    return icons[type] || 'bi-file-earmark';
  }

  getTypeBadgeClass(type: string): string {
    const classes: any = {
      'video': 'bg-danger',
      'youtube': 'bg-danger',
      'loom': 'bg-danger',
      'document': 'bg-primary',
      'link': 'bg-info',
      'article': 'bg-success',
      'other': 'bg-secondary'
    };
    return classes[type] || 'bg-secondary';
  }

  /** Converts a server-relative path (e.g. /uploads/...) to a full absolute URL. */
  getFileUrl(path: string): string {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `${environment.assetBase}${path}`;
  }

  /** Combines the legacy single pdfAttachment (if any) with the pdfAttachments array for display. */
  getAllPdfAttachments(material: any): any[] {
    const list = [...(material?.pdfAttachments || [])];
    if (material?.pdfAttachment?.filePath) list.unshift(material.pdfAttachment);
    return list;
  }

  // training-pdfs are protected (unlike thumbnails) — a raw <a href> can't
  // send the Authorization header, so fetch via HttpClient and open as a blob.
  viewPdfAttachment(attachment: any): void {
    const filePath = attachment?.filePath;
    if (!filePath) return;
    const win = window.open('', '_blank');
    this.trainingService.downloadFileBlob(this.getFileUrl(filePath)).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (win && !win.closed) win.location.href = url;
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      },
      error: () => {
        if (win && !win.closed) win.close();
        this.error = 'Failed to open PDF attachment';
      }
    });
  }

  /** Returns the best thumbnail URL for a material: uploaded thumbnail > YouTube auto-thumbnail > null */
  getMaterialThumbnail(material: any): string | null {
    const u = this.rawThumbnail(material);
    return u && !this.brokenImages.has(u) ? u : null;
  }

  brokenImages = new Set<string>();

  markImageBroken(url: string | null | undefined): void {
    if (url) { this.brokenImages.add(url); }
  }

  isFolderThumbOk(folder: any): boolean {
    return !!folder?.thumbnail && !this.brokenImages.has(this.getFileUrl(folder.thumbnail));
  }

  /** Stable on-brand cover variant (v0–v3) for materials without a thumbnail. */
  coverVariant(material: any): string {
    const s = String(material?._id || material?.title || '');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return 'v' + (h % 4);
  }

  getTypeChipClass(type: string): string {
    const c: any = { video: 'chip-danger', youtube: 'chip-danger', loom: 'chip-danger', document: 'chip-info', article: 'chip-success', link: 'chip-warning' };
    return c[type] || '';
  }

  private rawThumbnail(material: any): string | null {
    // If a manually uploaded thumbnail exists, use it
    if (material.thumbnail) {
      return this.getFileUrl(material.thumbnail);
    }
    // Auto-generate YouTube thumbnail from URL
    const url: string = material.url || '';
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (ytMatch) {
      return `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`;
    }
    return null;
  }
}
