import { ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { AdminService } from '../services/admin.service';
import { IpipelineService } from '../services/ipipeline.service';
import { ADMIN_NAV, NavGroup, NavItem, USER_NAV } from '../components/shared/sidebar/nav.config';

interface PaletteItem { kind: 'page' | 'person'; label: string; hint: string; icon: string; route: string; query?: Record<string, string>; }

/** Ctrl/⌘+K: jump to any page, or (admins) any person, from anywhere. Reuses the sidebar's navigation list. */
@Component({
  selector: 'app-command-palette',
  template: `
    <div *ngIf="open" class="cp-backdrop" (click)="close()">
      <div class="cp" role="dialog" aria-modal="true" aria-label="Command palette" (click)="$event.stopPropagation()">
        <div class="cp-search">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input #input type="text" [(ngModel)]="query" (ngModelChange)="onQuery($event)" (keydown)="onInputKey($event)"
                 placeholder="Jump to a page{{ auth.isAdmin() ? ' or person' : '' }}…" role="combobox" aria-expanded="true"
                 aria-controls="cp-list" [attr.aria-activedescendant]="'cp-opt-' + active" aria-label="Search pages and people" autocomplete="off">
          <kbd>Esc</kbd>
        </div>
        <ul id="cp-list" class="cp-list" role="listbox">
          <li *ngFor="let it of results; let i = index" [id]="'cp-opt-' + i" role="option" [attr.aria-selected]="i === active"
              [class.active]="i === active" (mouseenter)="active = i" (click)="go(it)">
            <i class="bi" [ngClass]="it.icon" aria-hidden="true"></i>
            <span class="cp-label">{{ it.label }}</span>
            <span class="cp-hint">{{ it.hint }}</span>
          </li>
          <li *ngIf="!results.length" class="cp-empty" role="option" aria-selected="false">{{ searching ? 'Searching people…' : 'No matches' }}</li>
        </ul>
        <div class="cp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> toggle</span></div>
      </div>
    </div>
  `,
  styles: [`
    .cp-backdrop { position: fixed; inset: 0; z-index: 2150; background: rgba(13,26,41,.45); display: flex; justify-content: center; align-items: flex-start; padding: 12vh 1rem 1rem; }
    .cp { width: min(600px, 100%); background: var(--card-bg, #fff); border-radius: var(--card-radius); box-shadow: 0 24px 64px rgba(13,26,41,.35); overflow: hidden; border: 1px solid var(--border-color); }
    .cp-search { display: flex; align-items: center; gap: .6rem; padding: .9rem 1.1rem; border-bottom: 1px solid var(--border-color); color: var(--gray-500); }
    .cp-search input { flex: 1; border: 0; outline: 0; background: transparent; font-size: 1.05rem; color: var(--gray-800); }
    kbd { font-size: .7rem; padding: .1rem .4rem; border: 1px solid var(--border-color); border-bottom-width: 2px; border-radius: 6px; background: var(--gray-50); color: var(--gray-600); margin-right: .2rem; font-family: inherit; }
    .cp-list { list-style: none; margin: 0; padding: .4rem; max-height: 50vh; overflow-y: auto; }
    .cp-list li { display: flex; align-items: center; gap: .7rem; padding: .55rem .7rem; border-radius: var(--border-radius-sm); cursor: pointer; color: var(--gray-800); }
    .cp-list li.active { background: var(--primary-light); }
    .cp-list li .bi { color: var(--gold-600); width: 1.2rem; text-align: center; }
    .cp-label { flex: 1; font-weight: 500; }
    .cp-hint { font-size: var(--font-size-xs); color: var(--gray-500); }
    .cp-empty { color: var(--gray-500); cursor: default !important; justify-content: center; }
    .cp-foot { display: flex; gap: 1rem; padding: .5rem 1rem; border-top: 1px solid var(--border-color); font-size: var(--font-size-xs); color: var(--gray-500); background: var(--gray-50); }
  `]
})
export class CommandPaletteComponent implements OnDestroy {
  @ViewChild('input') input?: ElementRef<HTMLInputElement>;
  open = false;
  query = '';
  active = 0;
  searching = false;
  results: PaletteItem[] = [];
  private pages: PaletteItem[] = [];
  private people: PaletteItem[] = [];
  private ipipelineAllowed = false;
  private q$ = new Subject<string>();
  private sub: Subscription;
  private opener: HTMLElement | null = null;

  constructor(public auth: AuthService, private admin: AdminService, private ipipeline: IpipelineService, private router: Router, private cdr: ChangeDetectorRef) {
    this.sub = this.q$.pipe(
      debounceTime(250), distinctUntilChanged(),
      switchMap(q => {
        if (!this.auth.isAdmin() || q.trim().length < 2) { this.searching = false; return of([] as PaletteItem[]); }
        this.searching = true;
        return this.admin.getUsers({ search: q.trim(), limit: 6 }).pipe(
          switchMap((res: any) => of((res?.users || []).slice(0, 6).map((u: any): PaletteItem => ({
            kind: 'person', label: u.name, hint: u.email, icon: 'bi-person-circle', route: '/admin/users', query: { search: u.email }
          })))),
          catchError(() => of([] as PaletteItem[])));
      })
    ).subscribe(people => { this.people = people; this.searching = false; this.refresh(); });
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && this.auth.isLoggedIn()) {
      e.preventDefault(); this.open ? this.close() : this.show();
    } else if (e.key === 'Escape' && this.open) { this.close(); }
  }

  private canSee(item: NavItem): boolean {
    const a = this.auth;
    switch (item.when) {
      case 'agent': return a.isAgent();
      case 'agentNotAdmin': return a.isAgent() && !a.isAdmin();
      case 'notAdmin': return !a.isAdmin();
      case 'ipipeline': return this.ipipelineAllowed;
      default: return true;
    }
  }

  private buildPages(): void {
    const groups: NavGroup[] = this.auth.isAdmin() ? [...USER_NAV, ...ADMIN_NAV] : USER_NAV;
    const seen = new Set<string>();
    this.pages = groups.flatMap(g => g.items.filter(i => this.canSee(i)).map((i): PaletteItem => ({ kind: 'page', label: i.label, hint: g.label, icon: i.icon, route: i.route })))
      .filter(p => (seen.has(p.route) ? false : (seen.add(p.route), true)));
  }

  show(): void {
    this.opener = document.activeElement as HTMLElement;
    this.query = ''; this.people = []; this.active = 0;
    if (this.auth.isAdmin()) this.ipipeline.hasAdminAccess().subscribe(ok => { this.ipipelineAllowed = ok; this.buildPages(); this.refresh(); });
    this.buildPages(); this.refresh();
    this.open = true;
    // Render and focus synchronously so characters typed right after Ctrl+K aren't lost.
    this.cdr.detectChanges();
    this.input?.nativeElement.focus();
  }

  close(): void { this.open = false; setTimeout(() => this.opener?.focus?.()); }

  onQuery(q: string): void { this.active = 0; this.q$.next(q); this.refresh(); }

  private refresh(): void {
    const q = this.query.trim().toLowerCase();
    const score = (p: PaletteItem) => { const l = p.label.toLowerCase(); return l.startsWith(q) ? 0 : l.split(/\s+/).some(w => w.startsWith(q)) ? 1 : l.includes(q) ? 2 : p.hint.toLowerCase().includes(q) ? 3 : 9; };
    const pages = q ? this.pages.filter(p => score(p) < 9).sort((a, b) => score(a) - score(b)) : this.pages;
    this.results = [...pages.slice(0, 10), ...this.people];
    if (this.active >= this.results.length) this.active = Math.max(0, this.results.length - 1);
  }

  onInputKey(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') { e.preventDefault(); this.active = (this.active + 1) % Math.max(1, this.results.length); this.scrollActive(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active = (this.active - 1 + this.results.length) % Math.max(1, this.results.length); this.scrollActive(); }
    else if (e.key === 'Enter' && this.results[this.active]) { e.preventDefault(); this.go(this.results[this.active]); }
  }

  private scrollActive(): void { setTimeout(() => document.getElementById('cp-opt-' + this.active)?.scrollIntoView({ block: 'nearest' })); }

  go(item: PaletteItem): void {
    this.open = false;
    this.router.navigate([item.route], item.query ? { queryParams: item.query } : undefined);
  }
}
