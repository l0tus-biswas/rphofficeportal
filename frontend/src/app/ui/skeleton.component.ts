import { Component, Input } from '@angular/core';

/**
 * Shimmering placeholder that mirrors the layout it replaces.
 *   <app-skeleton variant="table" [rows]="6" [cols]="5"></app-skeleton>
 *   <app-skeleton variant="cards" [rows]="4"></app-skeleton>        // KPI tiles
 *   <app-skeleton variant="list" [rows]="5"></app-skeleton>
 *   <app-skeleton variant="text" [rows]="3"></app-skeleton>
 */
@Component({
  selector: 'app-skeleton',
  template: `
    <div class="sk" role="status" aria-busy="true" aria-label="Loading">
      <ng-container [ngSwitch]="variant">
        <div *ngSwitchCase="'table'" class="sk-table">
          <div class="sk-row sk-head"><span class="sk-bar" *ngFor="let c of range(cols)"></span></div>
          <div class="sk-row" *ngFor="let r of range(rows)">
            <span class="sk-bar" *ngFor="let c of range(cols); let i = index" [style.width.%]="i === 0 ? 70 : 45 + ((r * 7 + i * 13) % 45)"></span>
          </div>
        </div>
        <div *ngSwitchCase="'cards'" class="sk-cards">
          <div class="sk-card" *ngFor="let r of range(rows)">
            <span class="sk-bar" style="width:55%"></span>
            <span class="sk-bar sk-big"></span>
          </div>
        </div>
        <div *ngSwitchCase="'list'" class="sk-list">
          <div class="sk-item" *ngFor="let r of range(rows)">
            <span class="sk-dot"></span>
            <div class="sk-lines"><span class="sk-bar" style="width:60%"></span><span class="sk-bar" style="width:40%"></span></div>
          </div>
        </div>
        <div *ngSwitchDefault class="sk-text">
          <span class="sk-bar" *ngFor="let r of range(rows); let last = last" [style.width.%]="last ? 60 : 100"></span>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .sk-bar, .sk-dot { display: block; position: relative; overflow: hidden; background: var(--gray-100); border-radius: 8px; height: 14px; }
    .sk-bar::after, .sk-dot::after { content: ''; position: absolute; inset: 0; transform: translateX(-100%);
      background: linear-gradient(90deg, transparent, rgba(255,255,255,.8), transparent); animation: sk-shimmer 1.3s infinite; }
    @keyframes sk-shimmer { to { transform: translateX(100%); } }
    .sk-row { display: flex; gap: 1.25rem; align-items: center; padding: 1.05rem 1.25rem; border-bottom: 1px solid var(--gray-100); }
    .sk-row .sk-bar { flex: 1; }
    .sk-head { background: var(--gray-50); padding-block: .85rem; }
    .sk-head .sk-bar { height: 10px; width: 50%; flex: 1; }
    .sk-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1rem; }
    .sk-card { padding: 1.25rem; border: 1px solid var(--border-color); border-radius: var(--card-radius); background: var(--surface); display: grid; gap: .9rem; }
    .sk-big { height: 34px; width: 38%; }
    .sk-list { display: grid; }
    .sk-item { display: flex; gap: 1rem; align-items: center; padding: .9rem 1.25rem; border-bottom: 1px solid var(--gray-100); }
    .sk-dot { width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0; }
    .sk-lines { flex: 1; display: grid; gap: .55rem; }
    .sk-text { display: grid; gap: .65rem; padding: 1rem 1.25rem; }
    @media (prefers-reduced-motion: reduce) { .sk-bar::after, .sk-dot::after { animation: none; } }
  `]
})
export class SkeletonComponent {
  @Input() variant: 'table' | 'cards' | 'list' | 'text' = 'text';
  @Input() rows = 5;
  @Input() cols = 5;
  range(n: number): number[] { return Array.from({ length: Math.max(0, n) }, (_, i) => i); }
}
