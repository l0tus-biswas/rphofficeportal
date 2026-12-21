import { Subscription, Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { UiPrefsService } from '../../services/ui-prefs.service';
import { Component, OnDestroy, ContentChild, ContentChildren, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnInit, Output, QueryList, SimpleChanges, TemplateRef } from '@angular/core';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DtCellDirective } from './dt-cell.directive';

export interface DtColumn<T = any> {
  key: string;
  label: string;
  /** Value used for display, search, sort and export. Defaults to row[key]. */
  value?: (row: T) => any;
  type?: 'text' | 'number' | 'currency' | 'date' | 'datetime' | 'chip';
  sortable?: boolean;            // default true
  hidden?: boolean;              // hidden by default (user can show it)
  locked?: boolean;              // cannot be hidden or moved
  align?: 'start' | 'center' | 'end';
  width?: string;                // CSS min-width
  exportable?: boolean;          // default true
  /** Server-side mode: the field name sent to the API as `sort`. Defaults to `key`. */
  sortField?: string;
}

/** What a server-side table asks its parent to load. `page` is 0-based. */
export interface DtQuery { page: number; pageSize: number; query: string; sortKey: string; sortField: string; sortDir: 'asc' | 'desc'; }

type SortDir = 'asc' | 'desc';
interface ColState { key: string; visible: boolean; }

/**
 * Standard data table: sort, search, column show/hide + drag to reorder, density, row selection with a bulk bar,
 * CSV export, page size + pagination, optional drag-to-reorder rows, skeleton/empty states and mobile card layout.
 *
 *   <app-data-table [columns]="cols" [data]="rows" [loading]="loading" storageKey="users" exportName="users" [selectable]="true">
 *     <div dtFilters> …extra filter controls… </div>
 *     <ng-template dtCell="status" let-row>…</ng-template>
 *     <ng-template #dtActions let-row>…buttons…</ng-template>
 *     <ng-template #dtBulk let-rows let-clear="clear">…</ng-template>
 *   </app-data-table>
 */
@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.component.html',
  styleUrls: ['./data-table.component.css']
})
export class DataTableComponent implements OnInit, OnChanges, OnDestroy {
  @Input() columns: DtColumn[] = [];
  @Input() data: any[] = [];
  @Input() loading = false;
  @Input() rowKey = '_id';
  @Input() pageSize = 10;
  @Input() pageSizes = [10, 25, 50, 100];
  @Input() searchable = true;
  @Input() searchPlaceholder = 'Search…';
  @Input() selectable = false;
  @Input() reorderRows = false;
  @Input() clickableRows = false;
  @Input() storageKey = '';
  @Input() exportName = 'export';
  @Input() showToolbarTools = true;
  @Input() emptyIcon = 'bi-inbox';
  @Input() emptyTitle = 'Nothing to show yet';
  @Input() emptyMessage = '';
  @Input() noun = 'rows';
  /** Server-side mode: the parent loads one page at a time. `data` is just the current page; `serverTotal` is the full count. */
  @Input() serverSide = false;
  @Input() serverTotal = 0;
  /** Server-side mode: 0-based page the parent is showing (lets a filter change jump the table back to page 1). */
  @Input() serverPage = 0;
  /** Pre-fills the search box (e.g. arriving from the command palette). */
  @Input() initialQuery = '';
  @Output() queryChange = new EventEmitter<DtQuery>();

  @Output() rowClick = new EventEmitter<any>();
  @Output() selectionChange = new EventEmitter<any[]>();
  @Output() rowsReordered = new EventEmitter<any[]>();

  @ContentChild('dtActions') actionsTpl?: TemplateRef<any>;
  @ContentChild('dtBulk') bulkTpl?: TemplateRef<any>;
  @ContentChildren(DtCellDirective) cellTpls!: QueryList<DtCellDirective>;

  query = '';
  sortKey = '';
  sortDir: SortDir = 'asc';
  page = 0;
  density: 'comfortable' | 'compact' = 'comfortable';
  colsOpen = false;
  colState: ColState[] = [];
  selection = new Set<any>();

  private prefsSub?: Subscription;
  private querySub?: Subscription;
  private query$ = new Subject<void>();

  constructor(private host: ElementRef<HTMLElement>, private prefs: UiPrefsService) {}

  ngOnInit(): void {
    if (this.initialQuery) this.query = this.initialQuery;
    this.initColumns();
    // Server preferences arrive a moment after login; re-apply the saved layout once they do.
    let first = true;
    this.prefsSub = this.prefs.loaded$.subscribe(() => { if (first) { first = false; return; } const size = this.pageSize; this.initColumns(); if (this.serverSide && size !== this.pageSize) { this.page = 0; this.emitQuery(); } });
    this.querySub = this.query$.pipe(debounceTime(300)).subscribe(() => this.emitQuery(true));
    // Deferred a tick: the parent reacts by setting its own `loading` flag, which must not change mid change-detection.
    if (this.serverSide) Promise.resolve().then(() => this.emitQuery());
  }

  ngOnDestroy(): void { this.prefsSub?.unsubscribe(); this.querySub?.unsubscribe(); }

  /** Server-side mode: ask the parent for the page described by the table's current state. */
  private emitQuery(_fromSearch = false): void {
    if (!this.serverSide) return;
    const col = this.sortKey ? this.columns.find(c => c.key === this.sortKey) : undefined;
    this.queryChange.emit({
      page: this.page, pageSize: this.pageSize, query: this.query.trim(),
      sortKey: this.sortKey, sortField: col?.sortField || this.sortKey, sortDir: this.sortDir
    });
  }

  ngOnChanges(ch: SimpleChanges): void {
    if (ch['columns'] && !ch['columns'].firstChange) this.initColumns();
    if (ch['serverPage'] && this.serverSide) this.page = this.serverPage;
    if (ch['data']) {
      // Keep the page in range and drop selections that no longer exist
      const keys = new Set((this.data || []).map(r => r[this.rowKey]));
      [...this.selection].forEach(k => { if (!keys.has(k)) this.selection.delete(k); });
      if (this.page > this.lastPage && !this.serverSide) this.page = this.lastPage;
    }
  }

  // ── columns ────────────────────────────────────────────
  private storeKey(): string { return this.storageKey ? 'dt.' + this.storageKey : ''; }

  private initColumns(): void {
    const saved = this.readPrefs();
    const known = new Map(this.columns.map(c => [c.key, c]));
    let order = this.columns.map(c => c.key);
    if (saved?.order) order = [...saved.order.filter((k: string) => known.has(k)), ...order.filter(k => !saved.order.includes(k))];
    const hidden = new Set<string>(saved?.hidden ?? this.columns.filter(c => c.hidden).map(c => c.key));
    this.colState = order.map(k => ({ key: k, visible: !hidden.has(k) || !!known.get(k)!.locked }));
    if (saved?.density) this.density = saved.density;
    if (saved?.pageSize && this.pageSizes.includes(saved.pageSize)) this.pageSize = saved.pageSize;
  }

  private readPrefs(): any {
    const k = this.storeKey(); return k ? this.prefs.get(k) : null;
  }

  private savePrefs(): void {
    const k = this.storeKey(); if (!k) return;
    this.prefs.set(k, {
      order: this.colState.map(s => s.key),
      hidden: this.colState.filter(s => !s.visible).map(s => s.key),
      density: this.density,
      pageSize: this.pageSize
    });
  }

  colOf(key: string): DtColumn { return this.columns.find(c => c.key === key)!; }
  get visibleCols(): DtColumn[] { return this.colState.filter(s => s.visible && this.colOf(s.key)).map(s => this.colOf(s.key)); }
  get hiddenCount(): number { return this.colState.filter(s => !s.visible).length; }
  toggleCol(s: ColState): void { if (this.colOf(s.key).locked) return; s.visible = !s.visible; this.savePrefs(); }

  dropCol(e: CdkDragDrop<ColState[]>): void {
    if (this.colOf(this.colState[e.previousIndex].key).locked) return;
    moveItemInArray(this.colState, e.previousIndex, e.currentIndex);
    this.savePrefs();
  }

  resetCols(): void {
    if (this.storeKey()) this.prefs.remove(this.storeKey());
    this.density = 'comfortable';
    this.initColumns();
  }

  setDensity(d: 'comfortable' | 'compact'): void { this.density = d; this.savePrefs(); }

  @HostListener('document:click', ['$event']) onDocClick(e: Event): void {
    if (this.colsOpen && !(this.host.nativeElement.querySelector('.dt-cols-wrap')?.contains(e.target as Node))) this.colsOpen = false;
  }
  @HostListener('document:keydown.escape') onEsc(): void {
    if (!this.colsOpen) return;
    this.colsOpen = false;
    this.host.nativeElement.querySelector<HTMLElement>('.dt-cols-btn')?.focus(); // return focus to where the menu came from
  }

  toggleColsMenu(): void {
    this.colsOpen = !this.colsOpen;
    if (this.colsOpen) setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.dt-pop input:not([disabled])')?.focus());
  }

  /** Keyboard alternative to dragging a column. Locked columns keep their place. */
  moveCol(i: number, delta: number): void {
    const j = i + delta;
    if (j < 0 || j >= this.colState.length) return;
    if (this.colOf(this.colState[i].key).locked || this.colOf(this.colState[j].key).locked) return;
    moveItemInArray(this.colState, i, j);
    this.savePrefs();
  }

  // ── values ─────────────────────────────────────────────
  raw(col: DtColumn, row: any): any { return col.value ? col.value(row) : row[col.key]; }

  text(col: DtColumn, row: any): string {
    const v = this.raw(col, row);
    if (v === null || v === undefined || v === '') return '';
    switch (col.type) {
      case 'currency': return typeof v === 'number' ? v.toLocaleString(undefined, { style: 'currency', currency: 'USD' }) : String(v);
      case 'number': return typeof v === 'number' ? v.toLocaleString() : String(v);
      case 'date': { const d = new Date(v); return isNaN(+d) ? String(v) : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
      case 'datetime': { const d = new Date(v); return isNaN(+d) ? String(v) : d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
      default: return String(v);
    }
  }

  cellTpl(key: string): TemplateRef<any> | null { return this.cellTpls?.find(c => c.key === key)?.tpl ?? null; }
  alignClass(c: DtColumn): string { return c.align ? 'dt-' + c.align : (c.type === 'number' || c.type === 'currency' ? 'dt-end' : ''); }

  // ── filter / sort / page ───────────────────────────────
  get filtered(): any[] {
    if (this.serverSide) return this.data || [];
    let rows = this.data || [];
    const q = this.query.trim().toLowerCase();
    if (q) {
      const cols = this.columns.filter(c => c.exportable !== false);
      rows = rows.filter(r => cols.some(c => this.text(c, r).toLowerCase().includes(q)));
    }
    if (this.sortKey) {
      const col = this.colOf(this.sortKey);
      if (col) {
        const dir = this.sortDir === 'asc' ? 1 : -1;
        rows = [...rows].sort((a, b) => dir * this.compare(col, a, b));
      }
    }
    return rows;
  }

  private compare(col: DtColumn, a: any, b: any): number {
    const x = this.raw(col, a), y = this.raw(col, b);
    if (x == null || x === '') return y == null || y === '' ? 0 : 1;
    if (y == null || y === '') return -1;
    if (col.type === 'date' || col.type === 'datetime') return +new Date(x) - +new Date(y);
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
  }

  sortBy(c: DtColumn): void {
    if (c.sortable === false) return;
    if (this.sortKey !== c.key) { this.sortKey = c.key; this.sortDir = 'asc'; }
    else if (this.sortDir === 'asc') this.sortDir = 'desc';
    else { this.sortKey = ''; this.sortDir = 'asc'; }
    this.page = 0;
    this.emitQuery();
  }

  ariaSort(c: DtColumn): string { return this.sortKey === c.key ? (this.sortDir === 'asc' ? 'ascending' : 'descending') : 'none'; }
  onQuery(): void { this.page = 0; if (this.serverSide) this.query$.next(); }
  get nounSingular(): string { return this.noun.replace(/(ses|s)$/, m => (m === 'ses' ? 's' : '')); }
  get total(): number { return this.serverSide ? this.serverTotal : this.filtered.length; }
  get lastPage(): number { return Math.max(0, Math.ceil(this.total / this.pageSize) - 1); }
  get pageRows(): any[] { if (this.serverSide) return this.data || []; return this.filtered.slice(this.page * this.pageSize, this.page * this.pageSize + this.pageSize); }
  get rangeStart(): number { return this.total ? this.page * this.pageSize + 1 : 0; }
  get rangeEnd(): number { return Math.min(this.total, (this.page + 1) * this.pageSize); }

  get pages(): (number | '…')[] {
    const last = this.lastPage, cur = this.page, out: (number | '…')[] = [];
    for (let i = 0; i <= last; i++) {
      if (i === 0 || i === last || Math.abs(i - cur) <= 1) out.push(i);
      else if (out[out.length - 1] !== '…') out.push('…');
    }
    return out;
  }

  go(p: number | '…'): void { if (typeof p === 'number') { this.page = Math.min(Math.max(0, p), this.lastPage); this.emitQuery(); } }
  setPageSize(n: number | string): void { this.pageSize = +n; this.page = 0; this.savePrefs(); this.emitQuery(); }

  get canReorder(): boolean { return this.reorderRows && !this.serverSide && !this.query && !this.sortKey; }

  dropRow(e: CdkDragDrop<any[]>): void {
    if (!this.canReorder) return;
    const offset = this.page * this.pageSize;
    const next = [...this.data];
    moveItemInArray(next, offset + e.previousIndex, offset + e.currentIndex);
    this.rowsReordered.emit(next);
  }

  trackRow = (_: number, r: any) => r[this.rowKey];

  // ── selection ──────────────────────────────────────────
  get selectedRows(): any[] { return (this.data || []).filter(r => this.selection.has(r[this.rowKey])); }
  get allOnPageSelected(): boolean { return this.pageRows.length > 0 && this.pageRows.every(r => this.selection.has(r[this.rowKey])); }
  get someOnPageSelected(): boolean { return this.pageRows.some(r => this.selection.has(r[this.rowKey])) && !this.allOnPageSelected; }

  toggleRow(r: any, ev?: Event): void {
    ev?.stopPropagation();
    const k = r[this.rowKey];
    this.selection.has(k) ? this.selection.delete(k) : this.selection.add(k);
    this.selectionChange.emit(this.selectedRows);
  }

  togglePage(): void {
    const all = this.allOnPageSelected;
    this.pageRows.forEach(r => (all ? this.selection.delete(r[this.rowKey]) : this.selection.add(r[this.rowKey])));
    this.selectionChange.emit(this.selectedRows);
  }

  selectAllFiltered(): void { this.filtered.forEach(r => this.selection.add(r[this.rowKey])); this.selectionChange.emit(this.selectedRows); }
  clearSelection = () => { this.selection.clear(); this.selectionChange.emit([]); };
  rowClicked(r: any): void { if (this.clickableRows) this.rowClick.emit(r); }
  /** Enter / Space on a focused row opens it (ignored when the key came from a control inside the row). */
  onRowKey(e: Event, r: any): void {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    this.rowClicked(r);
  }

  // ── export ─────────────────────────────────────────────
  exportCsv(): void {
    const cols = this.visibleCols.filter(c => c.exportable !== false);
    const rows = this.selection.size ? this.selectedRows : this.filtered;
    const esc = (v: string) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
    const lines = [cols.map(c => esc(c.label)).join(',')];
    rows.forEach(r => lines.push(cols.map(c => esc(this.text(c, r))).join(',')));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.exportName}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
