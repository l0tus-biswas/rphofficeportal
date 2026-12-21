import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { distinctUntilChanged, filter, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

/**
 * Per-user UI preferences (data-table columns, density, page size), saved on the server so they
 * follow the person across browsers and devices. localStorage stays as an instant, offline-safe
 * cache (namespaced by user id so two people sharing a browser don't see each other's layouts).
 */
@Injectable({ providedIn: 'root' })
export class UiPrefsService {
  private base = `${environment.apiUrl}/user/preferences`;
  private userId = '';
  private cache: Record<string, any> = {};
  private timers = new Map<string, any>();
  /** Emits each time server preferences finish loading (or the user changes). */
  readonly loaded$ = new BehaviorSubject<number>(0);

  constructor(private http: HttpClient, auth: AuthService) {
    auth.currentUser$.pipe(
      map(u => (u as any)?._id || (u as any)?.id || ''),
      distinctUntilChanged(),
      filter(id => !!id || this.userId !== '')
    ).subscribe(id => {
      this.userId = id; this.cache = {};
      if (!id) { this.loaded$.next(this.loaded$.value + 1); return; }
      this.http.get<any>(this.base).subscribe({
        next: res => { this.cache = res?.preferences || {}; this.loaded$.next(this.loaded$.value + 1); },
        error: () => { /* offline / old backend: local cache only */ }
      });
    });
  }

  private lsKey(key: string): string { return `rhp.pref.${this.userId || 'anon'}.${key}`; }

  get(key: string): any {
    if (this.cache[key]) return this.cache[key];
    try {
      const raw = localStorage.getItem(this.lsKey(key)) ?? localStorage.getItem('rhp.' + key); // legacy un-namespaced key
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  set(key: string, value: any): void {
    this.cache[key] = value;
    try { localStorage.setItem(this.lsKey(key), JSON.stringify(value)); } catch { /* storage unavailable */ }
    this.push(key, value);
  }

  remove(key: string): void {
    delete this.cache[key];
    try { localStorage.removeItem(this.lsKey(key)); localStorage.removeItem('rhp.' + key); } catch { /* ignore */ }
    this.push(key, null);
  }

  /** Debounced so dragging several columns sends one request. */
  private push(key: string, value: any): void {
    if (!this.userId) return;
    clearTimeout(this.timers.get(key));
    this.timers.set(key, setTimeout(() => {
      this.http.put(`${this.base}/${encodeURIComponent(key)}`, { value }).subscribe({ error: () => {} });
    }, 600));
  }
}
