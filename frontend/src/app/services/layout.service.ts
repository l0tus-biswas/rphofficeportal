import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const KEY = 'rhp.sidebar.collapsed';

/** Shell layout state: desktop rail collapse (persisted) + mobile drawer. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private collapsedSubject = new BehaviorSubject<boolean>(this.readCollapsed());
  private mobileOpenSubject = new BehaviorSubject<boolean>(false);

  collapsed$ = this.collapsedSubject.asObservable();
  mobileOpen$ = this.mobileOpenSubject.asObservable();

  get isMobile(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 991.98px)').matches;
  }

  /** Hamburger: drawer on mobile, collapse rail on desktop. */
  toggle(): void {
    if (this.isMobile) {
      this.mobileOpenSubject.next(!this.mobileOpenSubject.value);
    } else {
      const next = !this.collapsedSubject.value;
      this.collapsedSubject.next(next);
      try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* storage unavailable */ }
    }
  }

  closeMobile(): void {
    if (this.mobileOpenSubject.value) this.mobileOpenSubject.next(false);
  }

  private readCollapsed(): boolean {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  }
}
