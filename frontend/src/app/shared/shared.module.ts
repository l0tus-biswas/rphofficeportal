import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { QuillModule } from 'ngx-quill';
import { KbClickDirective } from '../directives/kb-click.directive';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { SkeletonComponent } from '../ui/skeleton.component';
import { PageHeaderComponent } from '../ui/page-header.component';
import { DataTableComponent } from '../ui/data-table/data-table.component';
import { DtCellDirective } from '../ui/data-table/dt-cell.directive';
import { FloatingDropdownDirective } from '../directives/floating-dropdown.directive';
import { ResponsiveTableDirective } from '../directives/responsive-table.directive';
import { SafePipe } from '../pipes/safe.pipe';
import { AppDatePipe } from '../pipes/app-date.pipe';
import { StripHtmlPipe } from '../pipes/rich-text.pipe';
import { RichTextPipe } from '../pipes/rich-text.pipe';
import { CardCanvasComponent } from '../components/shared/card-canvas/card-canvas.component';
import { ApaVersionHistoryComponent } from '../components/shared/apa-version-history/apa-version-history.component';
import { TrainingComponent } from '../components/training/training.component';

const DECLARED = [
  KbClickDirective,
  EmptyStateComponent,
  SkeletonComponent,
  PageHeaderComponent,
  DataTableComponent,
  DtCellDirective,
  FloatingDropdownDirective,
  ResponsiveTableDirective,
  SafePipe,
  AppDatePipe,
  StripHtmlPipe,
  RichTextPipe,
  CardCanvasComponent,
  ApaVersionHistoryComponent,
  TrainingComponent
];
const RE_EXPORTED = [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, DragDropModule, QuillModule];

/** Everything both the eager shell and the lazy feature modules need. */
@NgModule({
  declarations: DECLARED,
  imports: RE_EXPORTED,
  exports: [...RE_EXPORTED, ...DECLARED]
})
export class SharedModule { }
