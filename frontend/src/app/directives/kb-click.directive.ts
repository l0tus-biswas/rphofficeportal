import { Directive, ElementRef, HostListener, OnInit } from '@angular/core';

/**
 * Makes a click-only element (an <a> without href, a clickable card or list row) reachable and
 * operable from the keyboard: focusable, announced as a button, Enter / Space triggers (click).
 * Add the bare attribute:  <div class="card" (click)="open()" appKbClick>
 */
@Directive({ selector: '[appKbClick]' })
export class KbClickDirective implements OnInit {
  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    const e = this.el.nativeElement;
    if (!e.hasAttribute('tabindex')) e.setAttribute('tabindex', '0');
    if (!e.hasAttribute('role')) e.setAttribute('role', 'button');
  }

  @HostListener('keydown', ['$event'])
  onKey(ev: KeyboardEvent): void {
    if (ev.target !== this.el.nativeElement) return; // don't hijack keys typed into nested inputs
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.el.nativeElement.click(); }
  }
}
