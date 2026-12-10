import { AfterViewInit, Directive, ElementRef } from '@angular/core';

/**
 * Bootstrap dropdowns inside scrolling/clipped containers (tables, panels) get cut off.
 * This makes every dropdown use fixed positioning so the menu floats above everything.
 */
@Directive({ selector: '[data-bs-toggle="dropdown"]' })
export class FloatingDropdownDirective implements AfterViewInit {
  constructor(private el: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    const bs = (window as any).bootstrap;
    if (!bs?.Dropdown) return;
    bs.Dropdown.getOrCreateInstance(this.el.nativeElement, {
      popperConfig: (d: any) => ({ ...d, strategy: 'fixed' })
    });
  }
}
