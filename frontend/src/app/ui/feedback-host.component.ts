import { AfterViewChecked, Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { ConfirmService, ToastService } from './feedback.service';

/** Mounted once in app.component.html; renders every toast and the confirm dialog. */
@Component({
  selector: 'app-feedback-host',
  template: `
    <div class="toast-stack" role="region" aria-label="Notifications">
      <div *ngFor="let t of toast.toasts$ | async" class="toast-item" [ngClass]="'toast-' + t.kind"
           [attr.role]="t.kind === 'error' ? 'alert' : 'status'">
        <i class="bi" [ngClass]="icon(t.kind)" aria-hidden="true"></i>
        <span class="toast-msg">{{ t.message }}</span>
        <button type="button" class="toast-x" (click)="toast.dismiss(t.id)" aria-label="Dismiss notification"><i class="bi bi-x-lg"></i></button>
      </div>
    </div>

    <div *ngIf="confirm.state$ | async as c" class="cfm-backdrop" (click)="c.resolve(false)">
      <div class="cfm" role="alertdialog" aria-modal="true" aria-labelledby="cfm-title" aria-describedby="cfm-msg"
           (click)="$event.stopPropagation()">
        <div class="cfm-icon" [class.cfm-icon-danger]="c.destructive"><i class="bi" [ngClass]="c.destructive ? 'bi-exclamation-triangle' : 'bi-question-circle'"></i></div>
        <h2 id="cfm-title" class="cfm-title">{{ c.title || (c.destructive ? 'Are you sure?' : 'Please confirm') }}</h2>
        <p id="cfm-msg" class="cfm-msg">{{ c.message }}</p>
        <div class="cfm-actions">
          <button type="button" class="btn btn-outline-secondary" (click)="c.resolve(false)">{{ c.cancelText || 'Cancel' }}</button>
          <button #okBtn type="button" class="btn" [ngClass]="c.destructive ? 'btn-danger' : 'btn-primary'" (click)="c.resolve(true)">
            {{ c.confirmText || (c.destructive ? 'Yes, continue' : 'Confirm') }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .toast-stack { position: fixed; right: 1rem; bottom: 1rem; z-index: 2100; display: flex; flex-direction: column; gap: .5rem; max-width: min(420px, calc(100vw - 2rem)); }
    .toast-item { display: flex; align-items: flex-start; gap: .65rem; padding: .75rem .9rem; border-radius: var(--border-radius); background: #fff; color: var(--gray-800);
      border: 1px solid var(--border-color); border-left-width: 4px; box-shadow: var(--card-shadow-hover); animation: toast-in .18s ease; font-size: var(--font-size-sm); }
    .toast-item > .bi { font-size: 1.05rem; margin-top: .05rem; }
    .toast-msg { flex: 1; line-height: 1.45; word-break: break-word; }
    .toast-x { background: none; border: 0; color: var(--gray-500); padding: 0 .15rem; cursor: pointer; }
    .toast-x:hover { color: var(--gray-800); }
    .toast-success { border-left-color: var(--success); } .toast-success > .bi { color: var(--success); }
    .toast-error { border-left-color: var(--danger); } .toast-error > .bi { color: var(--danger); }
    .toast-warning { border-left-color: var(--warning); } .toast-warning > .bi { color: var(--warning); }
    .toast-info { border-left-color: var(--info); } .toast-info > .bi { color: var(--info); }
    @keyframes toast-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

    .cfm-backdrop { position: fixed; inset: 0; z-index: 2200; background: rgba(13,26,41,.5); display: flex; align-items: center; justify-content: center; padding: 1rem; animation: fade-in .12s ease; }
    .cfm { width: min(440px, 100%); background: #fff; border-radius: var(--card-radius); padding: 1.75rem 1.5rem 1.25rem; box-shadow: 0 24px 64px rgba(13,26,41,.3); text-align: center; }
    .cfm-icon { width: 52px; height: 52px; margin: 0 auto .9rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; background: var(--gold-50); color: var(--gold-600); }
    .cfm-icon-danger { background: var(--danger-light); color: var(--danger); }
    .cfm-title { font-family: var(--font-display); font-weight: 400; font-size: 1.55rem; color: var(--navy-900); margin: 0 0 .4rem; }
    .cfm-msg { color: var(--gray-600); font-size: .92rem; white-space: pre-line; margin: 0 0 1.25rem; }
    .cfm-actions { display: flex; gap: .6rem; justify-content: center; flex-wrap: wrap; }
    .cfm-actions .btn { min-width: 110px; }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class FeedbackHostComponent implements AfterViewChecked {
  @ViewChild('okBtn') okBtn?: ElementRef<HTMLButtonElement>;
  private focusedFor: unknown = null;
  private opener: HTMLElement | null = null;

  constructor(public toast: ToastService, public confirm: ConfirmService) {}

  icon(kind: string): string {
    return { success: 'bi-check-circle-fill', error: 'bi-x-octagon-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' }[kind] || 'bi-info-circle-fill';
  }

  ngAfterViewChecked(): void {
    const s = this.confirm.state$.value;
    if (s && this.focusedFor !== s) {
      this.focusedFor = s;
      this.opener = document.activeElement as HTMLElement;
      this.okBtn?.nativeElement.focus();
    } else if (!s && this.focusedFor) {
      this.focusedFor = null;
      this.opener?.focus?.();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const s = this.confirm.state$.value;
    if (!s) return;
    if (e.key === 'Escape') { e.preventDefault(); s.resolve(false); }
    if (e.key === 'Tab') { // keep focus inside the dialog
      const btns = Array.from(document.querySelectorAll<HTMLElement>('.cfm button'));
      if (!btns.length) return;
      const i = btns.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1) : (i === btns.length - 1 ? 0 : i + 1);
      e.preventDefault(); btns[next].focus();
    }
  }
}
