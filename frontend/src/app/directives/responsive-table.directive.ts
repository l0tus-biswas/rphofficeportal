import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy } from '@angular/core';

/**
 * Makes every `table.table` stack into labelled cards on small screens.
 * Copies each header label onto its cells (data-label) and flags the table with
 * `.table-stack`; the layout itself is pure CSS (see styles.css). Opt out with `.table-no-stack`.
 * Tables with multi-row or spanning headers are left as normal scrolling tables.
 */
@Directive({ selector: 'table.table:not(.table-no-stack)' })
export class ResponsiveTableDirective implements AfterViewInit, OnDestroy {
  private observer?: MutationObserver;
  private frame = 0;

  constructor(private host: ElementRef<HTMLTableElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    this.apply();
    // Rows are rendered/re-rendered by *ngFor; relabel when the DOM changes (outside Angular's zone).
    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.apply());
      });
      this.observer.observe(this.host.nativeElement, { childList: true, subtree: true });
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  private apply(): void {
    const table = this.host.nativeElement;
    const head = table.tHead;
    if (!head || head.rows.length !== 1) { table.classList.remove('table-stack'); return; }

    const headers = Array.from(head.rows[0].cells);
    if (headers.some(h => h.colSpan > 1 || h.rowSpan > 1)) { table.classList.remove('table-stack'); return; }

    const labels = headers.map(h => (h.textContent || '').replace(/\s+/g, ' ').trim());
    table.classList.add('table-stack');

    Array.from(table.tBodies).forEach(body => {
      Array.from(body.rows).forEach(row => {
        const cells = Array.from(row.cells);
        const spanning = cells.length === 1 && cells[0].colSpan > 1;
        row.classList.toggle('stack-spanning', spanning);
        if (spanning) return;
        cells.forEach((cell, i) => {
          const label = labels[i] ?? '';
          if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
        });
      });
    });
  }
}
