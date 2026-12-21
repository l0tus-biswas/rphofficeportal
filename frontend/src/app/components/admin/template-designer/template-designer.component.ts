import { ConfirmService } from '../../../ui/feedback.service';
import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { BusinessCardsService } from '../../../services/business-cards.service';
import { CARD_ICON_GLYPHS } from '../../shared/card-canvas/card-icons';

/**
 * Visual drag-position designer for card templates. Edits the SAME JSON shape
 * the server renderer consumes, so designs render identically at print time.
 * The parent owns persistence (templatesChange -> updateConfig).
 */
@Component({
  selector: 'app-template-designer',
  templateUrl: './template-designer.component.html',
  styleUrls: ['./template-designer.component.css']
})
export class TemplateDesignerComponent {
  private confirmSvc = inject(ConfirmService);
  @Input() templates: any[] = [];
  @Output() templatesChange = new EventEmitter<any[]>();

  tplIndex = 0;
  sideIndex = 0;
  selectedKey: string | null = null;
  displayWidth = 480;
  bgUploading = false;
  bgError = '';
  previewValues: { [k: string]: string } = {};   // stable empty map for the canvas

  readonly FONTS = ['Arial', 'Helvetica', 'Georgia', 'Times New Roman',
    'Courier New', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Impact'];
  readonly WEIGHTS = [300, 400, 500, 600, 700, 800];
  readonly ALIGNS = ['left', 'center', 'right'];
  readonly ICON_GLYPHS = CARD_ICON_GLYPHS;

  constructor(private svc: BusinessCardsService) {}

  // ── Selection getters ──
  get template(): any { return this.templates[this.tplIndex] || null; }
  get side(): any { return this.template?.sides?.[this.sideIndex] || null; }
  get selectedField(): any {
    if (!this.side || !this.selectedKey || this.selectedKey === 'photo') return null;
    return (this.side.fields || []).find((f: any) => f.key === this.selectedKey) || null;
  }
  get selectedIcon(): any {
    if (!this.side || !this.selectedKey) return null;
    return (this.side.icons || []).find((ic: any) => ic.key === this.selectedKey) || null;
  }
  get pw(): number { return this.template?.printFile?.widthPx || 750; }
  get ph(): number { return this.template?.printFile?.heightPx || 1200; }

  private emit(): void { this.templatesChange.emit(this.templates); }

  // ── Template CRUD ──
  selectTemplate(i: number): void { this.tplIndex = i; this.sideIndex = 0; this.selectedKey = null; }

  addTemplate(): void {
    const id = 'card-' + Date.now().toString(36);
    // Default to the landscape RHP layout: photo on the left, four contact
    // fields aligned to the icon strip on the right; static back.
    this.templates.push({
      id, name: 'New Card', syncProductId: 0,
      variants: [{ label: '50 pieces', syncVariantId: 0, price: 0 }],
      orientation: 'landscape',
      // bleedPx/safePx default to 0.125in * dpi when omitted (see cardRenderer's
      // bleedGeometry), but are set explicitly here so the numbers are visible
      // and editable from the start.
      printFile: { widthPx: 1050, heightPx: 600, dpi: 300, bleedPx: 38, safePx: 38 },
      sides: [this.rhpFrontSide(), this.rhpBackSide()]
    });
    this.tplIndex = this.templates.length - 1;
    this.sideIndex = 0; this.selectedKey = null;
    this.emit();
  }

  /**
   * Landscape front: left photo + name/title/email/phone beside the icon strip.
   * Every box here is kept inside the safe print area for the default 1050x600
   * canvas at bleedPx:38/safePx:38 (safe rect x:76 y:76 w:898 h:448, i.e. right
   * edge 974 / bottom edge 524) — the ACTUAL earlier version of this template
   * placed the email field's right edge at x1015 and the photo's bottom edge
   * at y560, both past the safe boundary, which is what got clipped when
   * printed. Keep new coordinates inside those bounds.
   */
  private rhpFrontSide(): any {
    return {
      placement: 'default', label: 'Front', backgroundImage: '', fonts: [],
      photo: { x: 76, y: 76, w: 350, h: 448, fit: 'cover', shape: 'rect', borderRadius: 8 },
      fields: [
        { key: 'name',  label: 'Full Name', required: true,  x: 460, y: 100, w: 500, align: 'left', family: 'Arial', weight: 700, size: 46, color: '#ffffff' },
        { key: 'title', label: 'Title',     required: false, x: 460, y: 230, w: 500, align: 'left', family: 'Arial', weight: 400, size: 40, color: '#e5e7eb' },
        { key: 'email', label: 'Email',     required: true,  x: 460, y: 350, w: 500, align: 'left', family: 'Arial', weight: 400, size: 34, color: '#ffffff' },
        { key: 'phone', label: 'Phone',     required: true,  x: 460, y: 440, w: 500, align: 'left', family: 'Arial', weight: 400, size: 38, color: '#ffffff' }
      ]
    };
  }

  /** Landscape back: fully static design (RHP solutions art), no fields. */
  private rhpBackSide(): any {
    return { placement: 'back', label: 'Back', backgroundImage: '', fonts: [], photo: null, fields: [] };
  }

  get orientation(): string {
    if (!this.template) return 'landscape';
    return this.template.orientation || (this.pw >= this.ph ? 'landscape' : 'portrait');
  }

  setOrientation(o: 'portrait' | 'landscape'): void {
    if (!this.template) return;
    const pf = this.template.printFile;
    const w = pf.widthPx, h = pf.heightPx;
    this.template.orientation = o;
    if (o === 'landscape' && w < h) { pf.widthPx = h; pf.heightPx = w; }
    if (o === 'portrait' && w > h) { pf.widthPx = h; pf.heightPx = w; }
    this.emit();
  }

  duplicateTemplate(i: number): void {
    const copy = JSON.parse(JSON.stringify(this.templates[i]));
    copy.id = (copy.id || 'card') + '-copy-' + Date.now().toString(36);
    copy.name = (copy.name || 'Card') + ' (copy)';
    this.templates.splice(i + 1, 0, copy);
    this.tplIndex = i + 1;
    this.emit();
  }

  async deleteTemplate(i: number): Promise<void> {
    if (!(await this.confirmSvc.ask('Delete this template? This cannot be undone.'))) return;
    this.templates.splice(i, 1);
    this.tplIndex = Math.max(0, Math.min(this.tplIndex, this.templates.length - 1));
    this.sideIndex = 0; this.selectedKey = null;
    this.emit();
  }

  // ── Variant CRUD ──
  addVariant(): void {
    this.template.variants = this.template.variants || [];
    this.template.variants.push({ label: '', syncVariantId: 0, price: 0 });
    this.emit();
  }
  removeVariant(i: number): void { this.template.variants.splice(i, 1); this.emit(); }

  // ── Side CRUD ──
  selectSide(i: number): void { this.sideIndex = i; this.selectedKey = null; }

  addSide(): void {
    const used = (this.template.sides || []).map((s: any) => s.placement);
    const placement = used.includes('default') ? 'back' : 'default';
    const label = placement === 'default' ? 'Front' : 'Back';
    this.template.sides.push(this.defaultSide(placement, label));
    this.sideIndex = this.template.sides.length - 1;
    this.emit();
  }

  removeSide(i: number): void {
    if (this.template.sides.length <= 1) return;
    this.template.sides.splice(i, 1);
    this.sideIndex = 0; this.selectedKey = null;
    this.emit();
  }

  private defaultSide(placement: string, label: string): any {
    return { placement, label, backgroundImage: '', fonts: [], photo: null, fields: [] };
  }

  // ── Background upload ──
  onBgSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) return;
    this.bgError = ''; this.bgUploading = true;
    this.svc.uploadTemplateAsset(file).subscribe({
      next: (res) => { this.side.backgroundImage = res.url; this.bgUploading = false; this.emit(); },
      error: (err) => { this.bgError = err?.error?.message || 'Upload failed.'; this.bgUploading = false; }
    });
  }
  clearBg(): void { this.side.backgroundImage = ''; this.emit(); }

  // ── Photo frame ──
  togglePhoto(): void {
    if (this.side.photo) { this.side.photo = null; if (this.selectedKey === 'photo') this.selectedKey = null; }
    else {
      const w = 300;
      this.side.photo = { x: Math.round((this.pw - w) / 2), y: 120, w, h: 300, fit: 'cover', shape: 'circle' };
      this.selectedKey = 'photo';
    }
    this.emit();
  }

  // ── Field CRUD ──
  addField(): void {
    const n = (this.side.fields || []).length + 1;
    const key = 'field' + n + '_' + Date.now().toString(36).slice(-3);
    this.side.fields = this.side.fields || [];
    this.side.fields.push({
      key, label: 'New Field', required: false,
      x: 75, y: 300, w: this.pw - 150, align: 'center',
      family: 'Arial', weight: 400, size: 32, color: '#333333'
    });
    this.selectedKey = key;
    this.emit();
  }

  removeField(key: string): void {
    this.side.fields = (this.side.fields || []).filter((f: any) => f.key !== key);
    if (this.selectedKey === key) this.selectedKey = null;
    this.emit();
  }

  // ── Icon CRUD (real, positioned circle+glyph elements — see card-icons.ts) ──
  addIcon(): void {
    const n = (this.side.icons || []).length + 1;
    const key = 'icon' + n + '_' + Date.now().toString(36).slice(-3);
    this.side.icons = this.side.icons || [];
    this.side.icons.push({
      key, glyph: this.ICON_GLYPHS[0], x: 75, y: 75, size: 60,
      bg: '#ffffff', color: '#2d3748'
    });
    this.selectedKey = key;
    this.emit();
  }

  removeIcon(key: string): void {
    this.side.icons = (this.side.icons || []).filter((ic: any) => ic.key !== key);
    if (this.selectedKey === key) this.selectedKey = null;
    this.emit();
  }

  // ── Background layer (position/resize) ──
  ensureBgRect(): any {
    if (!this.side.bgRect) this.side.bgRect = { x: 0, y: 0, w: this.pw, h: this.ph };
    if (!this.side.bgFit) this.side.bgFit = 'fill';
    return this.side.bgRect;
  }
  selectBgLayer(): void { this.ensureBgRect(); this.onSelect('bg'); }
  resetBg(): void { this.side.bgRect = { x: 0, y: 0, w: this.pw, h: this.ph }; this.emit(); }

  // ── Canvas events ──
  onSelect(key: string | null): void { this.selectedKey = key; }

  private targetFor(key: string): any {
    if (key === 'photo') return this.side.photo;
    if (key === 'bg') return this.ensureBgRect();
    const icon = (this.side.icons || []).find((ic: any) => ic.key === key);
    if (icon) return icon;
    return (this.side.fields || []).find((f: any) => f.key === key);
  }

  onMove(e: { key: string; x: number; y: number }): void {
    const item = this.targetFor(e.key);
    if (item) { item.x = e.x; item.y = e.y; this.emit(); }
  }

  onResizeItem(e: { key: string; w: number; h: number }): void {
    const item = this.targetFor(e.key);
    if (!item) return;
    // Icons are circles (a single `size`, not independent w/h) — the shared
    // drag-resize handle in card-canvas reports a w/h pair regardless, so
    // collapse it to one uniform size here.
    if ('size' in item) { item.size = Math.max(20, Math.round((e.w + e.h) / 2)); }
    else { item.w = e.w; item.h = e.h; }
    this.emit();
  }

  // Any inline field/style edit funnels through here to bubble persistence.
  changed(): void { this.emit(); }

  trackByIndex(i: number): number { return i; }
}
