import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { UiPrefsService } from './ui-prefs.service';

export type ThemeMode = 'light' | 'dark' | 'system';

/** Light / dark / follow-the-OS. The choice is cached locally (so index.html can apply it before first paint) and saved per user. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private static LS = 'rhp.theme';
  readonly mode$ = new BehaviorSubject<ThemeMode>((localStorage.getItem(ThemeService.LS) as ThemeMode) || 'system');
  private mql = window.matchMedia('(prefers-color-scheme: dark)');

  constructor(private prefs: UiPrefsService) {
    this.apply();
    this.mql.addEventListener('change', () => { if (this.mode$.value === 'system') this.apply(); });
    // When the signed-in user's saved preference arrives, it wins over this browser's cache.
    this.prefs.loaded$.subscribe(() => {
      const saved = this.prefs.get('theme')?.mode as ThemeMode | undefined;
      if (saved && saved !== this.mode$.value) { this.mode$.next(saved); localStorage.setItem(ThemeService.LS, saved); this.apply(); }
    });
  }

  get isDark(): boolean { const m = this.mode$.value; return m === 'dark' || (m === 'system' && this.mql.matches); }

  set(mode: ThemeMode): void {
    this.mode$.next(mode);
    localStorage.setItem(ThemeService.LS, mode);
    this.prefs.set('theme', { mode });
    this.apply();
  }

  /** Quick toggle between the two visible states. */
  toggle(): void { this.set(this.isDark ? 'light' : 'dark'); }

  private apply(): void {
    const el = document.documentElement;
    const dark = this.isDark;
    if (dark) { el.setAttribute('data-theme', 'dark'); el.setAttribute('data-bs-theme', 'dark'); }
    else { el.removeAttribute('data-theme'); el.removeAttribute('data-bs-theme'); }
  }
}
