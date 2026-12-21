import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { DataTableComponent, DtColumn, DtQuery } from './data-table.component';
import { DtCellDirective } from './dt-cell.directive';
import { EmptyStateComponent } from '../empty-state.component';
import { SkeletonComponent } from '../skeleton.component';
import { UiPrefsService } from '../../services/ui-prefs.service';

const COLS: DtColumn[] = [
  { key: 'name', label: 'Name', locked: true, value: (r: any) => r.name },
  { key: 'agent', label: 'Agent', value: (r: any) => r.agent?.name || '' },        // agent may be a deleted user (null)
  { key: 'amount', label: 'Amount', type: 'currency', value: (r: any) => r.amount },
  { key: 'doc', label: 'Document', hidden: true, value: (r: any) => r.document?.title }  // document may be deleted
];
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ _id: 'r' + i, name: 'Row ' + String(i).padStart(2, '0'), agent: { name: i % 2 ? 'Zed' : 'Amy' }, amount: i * 10, document: { title: 'Doc ' + i } }));

class FakePrefs {
  store: Record<string, any> = {};
  loaded$ = new BehaviorSubject<number>(0);
  get(k: string) { return this.store[k] || null; }
  set(k: string, v: any) { this.store[k] = v; }
  remove(k: string) { delete this.store[k]; }
}

describe('DataTableComponent', () => {
  let fixture: ComponentFixture<DataTableComponent>;
  let cmp: DataTableComponent;
  let prefs: FakePrefs;

  function make(data: any[], extra: Partial<DataTableComponent> = {}) {
    cmp.columns = COLS; cmp.data = data; cmp.storageKey = 't'; cmp.pageSize = 10;
    Object.assign(cmp, extra);
    cmp.ngOnChanges({ data: { currentValue: data, previousValue: [], firstChange: true, isFirstChange: () => true } });
    fixture.detectChanges();
  }
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    prefs = new FakePrefs();
    TestBed.configureTestingModule({
      declarations: [DataTableComponent, DtCellDirective, EmptyStateComponent, SkeletonComponent],
      imports: [CommonModule, FormsModule, DragDropModule, HttpClientTestingModule],
      providers: [{ provide: UiPrefsService, useValue: prefs }]
    });
    fixture = TestBed.createComponent(DataTableComponent);
    cmp = fixture.componentInstance;
  });

  it('renders one page of rows and the range footer', () => {
    make(rows(25));
    expect(el().querySelectorAll('tbody tr').length).toBe(10);
    expect(el().querySelector('.dt-range')!.textContent).toContain('Showing 1–10 of 25');
  });

  it('paginates and clamps the page when data shrinks', () => {
    make(rows(25));
    cmp.go(2);
    expect(cmp.pageRows.length).toBe(5);
    cmp.data = rows(3);
    cmp.ngOnChanges({ data: { currentValue: cmp.data, previousValue: [], firstChange: false, isFirstChange: () => false } });
    expect(cmp.page).toBe(0);
  });

  it('filters by search across visible text columns, case-insensitively', () => {
    make(rows(25));
    cmp.query = 'row 07'; cmp.onQuery();
    expect(cmp.total).toBe(1);
    expect(cmp.pageRows[0].name).toBe('Row 07');
  });

  it('cycles sort asc → desc → off and sorts numerically-aware', () => {
    make([{ _id: 'a', name: 'Row 10' }, { _id: 'b', name: 'Row 2' }, { _id: 'c', name: 'Row 1' }]);
    const name = COLS[0];
    cmp.sortBy(name);
    expect(cmp.filtered.map(r => r.name)).toEqual(['Row 1', 'Row 2', 'Row 10']);
    cmp.sortBy(name);
    expect(cmp.filtered.map(r => r.name)).toEqual(['Row 10', 'Row 2', 'Row 1']);
    cmp.sortBy(name);
    expect(cmp.sortKey).toBe('');
  });

  it('does not crash on rows whose related record was deleted (null agent / document)', () => {
    const broken = [{ _id: 'x', name: 'Orphan', agent: null, amount: null, document: null }, { _id: 'y', name: 'Orphan 2' }];
    expect(() => make(broken)).not.toThrow();
    cmp.query = 'orphan'; cmp.onQuery();
    expect(cmp.total).toBe(2);
    cmp.sortBy(COLS[1]); cmp.sortBy(COLS[2]);          // sort on empty columns
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(cmp.text(COLS[3], broken[0])).toBe('');
  });

  it('shows the empty state only when there is nothing to show', () => {
    make([], { emptyTitle: 'Nothing here' });
    expect(el().textContent).toContain('Nothing here');
  });

  it('hides default-hidden columns and lets the user toggle them (locked ones cannot be hidden)', () => {
    make(rows(3));
    expect(cmp.visibleCols.map(c => c.key)).toEqual(['name', 'agent', 'amount']);
    cmp.toggleCol(cmp.colState.find(s => s.key === 'doc')!);
    expect(cmp.visibleCols.map(c => c.key)).toContain('doc');
    cmp.toggleCol(cmp.colState.find(s => s.key === 'name')!);
    expect(cmp.visibleCols.map(c => c.key)).toContain('name');
  });

  it('moveCol reorders columns from the keyboard but never moves locked columns', () => {
    make(rows(3));
    const before = cmp.colState.map(s => s.key);        // name(locked), agent, amount, doc
    cmp.moveCol(2, -1);
    expect(cmp.colState.map(s => s.key)).toEqual([before[0], before[2], before[1], before[3]]);
    cmp.moveCol(1, -1);                                  // would swap with the locked first column
    expect(cmp.colState[0].key).toBe('name');
  });

  it('saves column layout, density and page size to the prefs store and restores them', () => {
    make(rows(3));
    cmp.setDensity('compact'); cmp.setPageSize(25);
    cmp.toggleCol(cmp.colState.find(s => s.key === 'amount')!);
    expect(prefs.store['dt.t']).toEqual(jasmine.objectContaining({ density: 'compact', pageSize: 25, hidden: jasmine.arrayContaining(['amount', 'doc']) }));

    const f2 = TestBed.createComponent(DataTableComponent); const c2 = f2.componentInstance;
    c2.columns = COLS; c2.data = []; c2.storageKey = 't'; c2.ngOnInit();
    expect(c2.density).toBe('compact');
    expect(c2.pageSize).toBe(25);
    expect(c2.visibleCols.map(c => c.key)).toEqual(['name', 'agent']);
  });

  it('selection: select page, select one, clear, and drop selections that disappear', () => {
    make(rows(15), { selectable: true });
    cmp.togglePage();
    expect(cmp.selection.size).toBe(10);
    expect(cmp.allOnPageSelected).toBeTrue();
    cmp.toggleRow(cmp.pageRows[0]);
    expect(cmp.selection.size).toBe(9);
    cmp.data = rows(5);
    cmp.ngOnChanges({ data: { currentValue: cmp.data, previousValue: [], firstChange: false, isFirstChange: () => false } });
    expect([...cmp.selection].every(k => ['r0', 'r1', 'r2', 'r3', 'r4'].includes(k))).toBeTrue();
    cmp.clearSelection();
    expect(cmp.selection.size).toBe(0);
  });

  it('Enter on a focused clickable row opens it; keys from inner controls are ignored', () => {
    make(rows(3), { clickableRows: true });
    const opened: any[] = []; cmp.rowClick.subscribe(r => opened.push(r));
    const tr = el().querySelector('tbody tr') as HTMLElement;
    expect(tr.getAttribute('tabindex')).toBe('0');
    tr.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(opened.length).toBe(1);
    const inner = document.createElement('button'); tr.appendChild(inner);
    inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(opened.length).toBe(1);
  });

  describe('server-side mode', () => {
    it('emits the first page request on init and does not filter or slice locally', async () => {
      const q: DtQuery[] = []; cmp.queryChange.subscribe(x => q.push(x));
      make(rows(10), { serverSide: true, serverTotal: 240 });
      await Promise.resolve();
      expect(q[0]).toEqual(jasmine.objectContaining({ page: 0, pageSize: 10, query: '' }));
      expect(cmp.total).toBe(240);
      expect(cmp.pageRows.length).toBe(10);
      expect(cmp.lastPage).toBe(23);
    });

    it('asks for the right page, size and sort', async () => {
      const q: DtQuery[] = []; cmp.queryChange.subscribe(x => q.push(x));
      make(rows(10), { serverSide: true, serverTotal: 240 });
      await Promise.resolve();
      cmp.go(3);
      expect(q[q.length - 1].page).toBe(3);
      cmp.setPageSize(50);
      expect(q[q.length - 1]).toEqual(jasmine.objectContaining({ page: 0, pageSize: 50 }));
      const col = { ...COLS[2], sortField: 'premiumAmount' }; cmp.columns = [COLS[0], COLS[1], col, COLS[3]];
      cmp.sortBy(col);
      expect(q[q.length - 1]).toEqual(jasmine.objectContaining({ sortField: 'premiumAmount', sortDir: 'asc', page: 0 }));
    });

    it('debounces search and returns to page 1', fakeAsync(() => {
      const q: DtQuery[] = []; cmp.queryChange.subscribe(x => q.push(x));
      make(rows(10), { serverSide: true, serverTotal: 240 });
      tick();
      cmp.go(4);
      const n = q.length;
      cmp.query = 'smi'; cmp.onQuery(); cmp.query = 'smith'; cmp.onQuery();
      tick(200);
      expect(q.length).toBe(n);          // still waiting
      tick(101);
      expect(q.length).toBe(n + 1);      // one request for the final text
      expect(q[q.length - 1]).toEqual(jasmine.objectContaining({ query: 'smith', page: 0 }));
      cmp.ngOnDestroy();
    }));
  });
});
