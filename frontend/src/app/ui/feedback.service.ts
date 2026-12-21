import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';
export interface Toast { id: number; kind: ToastKind; message: string; }

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  /** Red confirm button, for deletes and other irreversible actions. */
  destructive?: boolean;
}
export interface ConfirmState extends ConfirmOptions { resolve: (ok: boolean) => void; }

/** Non-blocking replacement for window.alert(). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly toasts$ = new BehaviorSubject<Toast[]>([]);

  show(message: string, kind: ToastKind = 'info', durationMs = kind === 'error' ? 7000 : 4000): void {
    const id = ++this.seq;
    this.toasts$.next([...this.toasts$.value, { id, kind, message }]);
    if (durationMs > 0) setTimeout(() => this.dismiss(id), durationMs);
  }
  success(message: string): void { this.show(message, 'success'); }
  error(message: string): void { this.show(message, 'error'); }
  warning(message: string): void { this.show(message, 'warning'); }
  info(message: string): void { this.show(message, 'info'); }
  dismiss(id: number): void { this.toasts$.next(this.toasts$.value.filter(t => t.id !== id)); }
}

/** Promise-based replacement for window.confirm(). `await confirm.ask('…')`. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly state$ = new BehaviorSubject<ConfirmState | null>(null);

  ask(options: ConfirmOptions | string): Promise<boolean> {
    const opts: ConfirmOptions = typeof options === 'string' ? { message: options } : options;
    // A second dialog while one is open cancels the first.
    this.state$.value?.resolve(false);
    return new Promise<boolean>(resolve => {
      this.state$.next({
        destructive: ConfirmService.looksDestructive(opts.message),
        confirmText: ConfirmService.verbFor(opts.message),
        ...opts,
        resolve: ok => { this.state$.next(null); resolve(ok); }
      });
    });
  }

  /** A specific button label beats a generic "Yes, continue" (undefined keeps the default). */
  static verbFor(message: string): string | undefined {
    const m = message.trim().toLowerCase();
    if (/^(are you sure you want to )?(permanently )?delete\b/.test(m)) return 'Delete';
    if (/^(are you sure you want to )?remove\b/.test(m)) return 'Remove';
    if (/^reject\b/.test(m)) return 'Reject';
    if (/^unappoint\b/.test(m)) return 'Unappoint';
    if (/^disconnect\b/.test(m)) return 'Disconnect';
    if (/^approve\b/.test(m)) return 'Approve';
    if (/^deactivate\b/.test(m)) return 'Deactivate';
    return undefined;
  }

  /** Delete/remove/cancel-style wording gets the red button automatically. */
  static looksDestructive(message: string): boolean {
    return /\b(delete|remove|permanently|cannot be undone|unappoint|disconnect|deactivate|reject|cancel (your )?subscription)\b/i.test(message);
  }
}
