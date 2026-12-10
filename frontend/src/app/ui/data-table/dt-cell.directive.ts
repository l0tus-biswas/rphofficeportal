import { Directive, Input, TemplateRef } from '@angular/core';

/** Custom cell renderer: <ng-template dtCell="status" let-row let-value="value">…</ng-template> */
@Directive({ selector: 'ng-template[dtCell]' })
export class DtCellDirective {
  @Input('dtCell') key = '';
  constructor(public tpl: TemplateRef<any>) {}
}
