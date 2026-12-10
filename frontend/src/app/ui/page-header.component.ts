import { Component, Input } from '@angular/core';

export interface Crumb { label: string; link?: string; }

/**
 * Standard page header: breadcrumbs, serif title with icon tile, subtitle, and an actions slot.
 *   <app-page-header title="Recruits" subtitle="People you've personally referred." icon="bi-people-fill"
 *                    [crumbs]="[{label:'Team', link:'/my-team'}]">
 *     <button class="btn btn-primary">Invite</button>
 *   </app-page-header>
 */
@Component({
  selector: 'app-page-header',
  template: `
    <header class="ph">
      <div class="ph-main">
        <nav class="ph-crumbs" *ngIf="crumbs?.length" aria-label="Breadcrumb">
          <ng-container *ngFor="let c of crumbs; let last = last">
            <a *ngIf="c.link && !last" [routerLink]="c.link">{{ c.label }}</a>
            <span *ngIf="!c.link || last">{{ c.label }}</span>
            <i *ngIf="!last" class="bi bi-chevron-right"></i>
          </ng-container>
        </nav>
        <h1 class="ph-title"><i *ngIf="icon" class="bi" [ngClass]="icon"></i>{{ title }}</h1>
        <p class="ph-sub" *ngIf="subtitle">{{ subtitle }}</p>
      </div>
      <div class="ph-actions"><ng-content></ng-content></div>
    </header>
  `,
  styles: [`
    .ph { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 1rem 1.5rem; margin-bottom: 2rem; }
    .ph-main { min-width: 0; }
    .ph-crumbs { display: flex; align-items: center; gap: .45rem; font-size: .75rem; font-weight: 600; letter-spacing: .02em; color: var(--gray-500); margin-bottom: .6rem; }
    .ph-crumbs a { color: var(--gray-500); text-decoration: none; }
    .ph-crumbs a:hover { color: var(--gold-600); }
    .ph-crumbs i { font-size: .6rem; color: var(--gray-300); }
    .ph-title { margin: 0 !important; display: flex; align-items: center; }
    .ph-sub { color: var(--gray-500); font-size: .95rem; margin: .6rem 0 0; max-width: 62ch; }
    .ph-actions { display: flex; gap: .6rem; flex-wrap: wrap; align-items: center; }
    .ph-actions:empty { display: none; }
    @media (max-width: 767.98px) { .ph { align-items: flex-start; } .ph-actions { width: 100%; } .ph-actions > * { flex: 1 1 auto; } }
  `]
})
export class PageHeaderComponent {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() icon = '';
  @Input() crumbs: Crumb[] = [];
}
