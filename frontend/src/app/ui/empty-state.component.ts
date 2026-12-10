import { Component, Input } from '@angular/core';

/**
 * Consistent empty / zero-data state.
 *   <app-empty-state icon="bi-people" title="No recruits yet" message="Share your referral link to start building your team.">
 *     <a class="btn btn-primary" routerLink="/profile">Get my link</a>   <!-- optional action -->
 *   </app-empty-state>
 * Use `compact` inside cards/table cells, `tone="error"` for failed loads.
 */
@Component({
  selector: 'app-empty-state',
  template: `
    <div class="es" [class.es-compact]="compact" [class.es-error]="tone === 'error'" role="status">
      <div class="es-icon"><i class="bi" [ngClass]="tone === 'error' ? 'bi-exclamation-triangle' : icon"></i></div>
      <h4 class="es-title">{{ title }}</h4>
      <p class="es-message" *ngIf="message">{{ message }}</p>
      <div class="es-actions"><ng-content></ng-content></div>
    </div>
  `,
  styles: [`
    .es { text-align: center; padding: 3.5rem 1.5rem; }
    .es-compact { padding: 1.75rem 1rem; }
    .es-icon { width: 72px; height: 72px; margin: 0 auto 1.1rem; border-radius: 50%; display: flex; align-items: center; justify-content: center;
      background: var(--gold-50); color: var(--gold-600); font-size: 1.8rem; box-shadow: 0 0 0 8px rgba(182,154,98,.08); }
    .es-compact .es-icon { width: 52px; height: 52px; font-size: 1.3rem; margin-bottom: .75rem; box-shadow: none; }
    .es-error .es-icon { background: var(--danger-light); color: var(--danger); box-shadow: 0 0 0 8px rgba(201,52,47,.06); }
    .es-title { font-family: var(--font-display); font-weight: 400 !important; font-size: 1.6rem !important; color: var(--navy-900) !important; margin: 0 0 .35rem; }
    .es-compact .es-title { font-size: 1.25rem !important; }
    .es-message { color: var(--gray-500); max-width: 44ch; margin: 0 auto; font-size: .9rem; }
    .es-actions:not(:empty) { margin-top: 1.25rem; display: flex; gap: .6rem; justify-content: center; flex-wrap: wrap; }
  `]
})
export class EmptyStateComponent {
  @Input() icon = 'bi-inbox';
  @Input() title = 'Nothing here yet';
  @Input() message = '';
  @Input() compact = false;
  @Input() tone: 'neutral' | 'error' = 'neutral';
}
