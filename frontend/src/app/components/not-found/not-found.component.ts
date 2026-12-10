import { Component } from '@angular/core';

@Component({
  selector: 'app-not-found',
  template: `
    <div class="nf-wrap">
      <div class="nf-code" aria-hidden="true">404</div>
      <app-empty-state icon="bi-compass" title="Page not found"
        message="The page you're looking for doesn't exist or has been moved. Check the address or head back to your dashboard.">
        <a routerLink="/dashboard" class="btn btn-primary"><i class="bi bi-house me-2"></i>Go to dashboard</a>
        <a routerLink="/support" class="btn btn-outline-secondary"><i class="bi bi-life-preserver me-2"></i>Contact support</a>
      </app-empty-state>
    </div>
  `,
  styles: [`
    .nf-wrap { min-height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2rem 1rem; }
    .nf-code { font-family: var(--font-display); font-size: clamp(5rem, 16vw, 9rem); line-height: 1; letter-spacing: -.04em; color: var(--gold-500); opacity: .9; }
  `]
})
export class NotFoundComponent {}
