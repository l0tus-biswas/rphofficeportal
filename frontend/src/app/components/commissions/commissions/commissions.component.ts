import { Component, OnInit } from '@angular/core';
import { CommissionService, CommissionStatement } from '../../../services/commission.service';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-commissions',
  templateUrl: './commissions.component.html',
  styleUrls: ['./commissions.component.css']
})
export class CommissionsComponent implements OnInit {
  statements: CommissionStatement[] = [];
  columns: DtColumn[] = [
    { key: 'payPeriod', label: 'Pay period', type: 'date' },
    { key: 'carriers', label: 'Carriers', value: (s: any) => (s.carrierList || s.carriers || [s.carrier] || []).join(', ') },
    { key: 'file', label: 'File', hidden: true, value: (s: any) => s.originalFileName || 'statement.pdf' },
    { key: 'uploaded', label: 'Uploaded', type: 'date', value: (s: any) => s.uploadedAt },
    { key: 'notes', label: 'Notes', align: 'center', value: (s: any) => s.notes?.length || 0 }
  ];
  get latest(): any {
    return [...this.statements].sort((a: any, b: any) => +new Date(b.payPeriod) - +new Date(a.payPeriod))[0];
  }
  loading = true;
  error = '';

  // Filters
  filterCarrier = '';
  filterFrom = '';
  filterTo = '';

  // Notes modal
  showNotesModal = false;
  selectedStatementNotes: any[] = [];
  selectedStatementPayPeriod = '';
  selectedStatementId = '';

  // Note editing
  editingNoteId: string | null = null;
  editNoteText = '';

  constructor(private commissionService: CommissionService, public authService: AuthService) {}

  ngOnInit(): void {
    this.loadStatements();
  }

  loadStatements(): void {
    this.loading = true;
    this.error = '';

    this.commissionService.getStatements({
      carrier: this.filterCarrier || undefined,
      from: this.filterFrom || undefined,
      to: this.filterTo || undefined
    }).subscribe({
      next: (statements) => {
        this.statements = statements;
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load commission statements';
        this.loading = false;
      }
    });
  }

  viewStatement(statement: CommissionStatement): void {
    if (!statement._id) return;
    this.commissionService.downloadStatement(statement._id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
      },
      error: () => { this.error = 'Failed to view statement'; }
    });
  }

  downloadStatement(statement: CommissionStatement): void {
    if (!statement._id) return;
    this.commissionService.downloadStatement(statement._id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = statement.originalFileName || 'statement.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: () => { this.error = 'Failed to download statement'; }
    });
  }

  applyFilters(): void {
    this.loadStatements();
  }

  clearFilters(): void {
    this.filterCarrier = '';
    this.filterFrom = '';
    this.filterTo = '';
    this.loadStatements();
  }

  viewNotes(statement: CommissionStatement): void {
    if (!statement._id) return;
    this.selectedStatementId = statement._id;
    this.selectedStatementPayPeriod = String(statement.payPeriod);
    this.selectedStatementNotes = statement.notes || [];
    this.showNotesModal = true;
    this.editingNoteId = null;
    this.editNoteText = '';
    // Fetch fresh notes from the API
    this.commissionService.getNotes(statement._id).subscribe({
      next: (res) => {
        this.selectedStatementNotes = res.notes || [];
      },
      error: () => { /* fall back to cached notes already shown */ }
    });
  }

  closeNotesModal(): void {
    this.showNotesModal = false;
    this.selectedStatementNotes = [];
    this.selectedStatementId = '';
    this.editingNoteId = null;
    this.editNoteText = '';
  }

  editNote(note: any): void {
    this.editingNoteId = note._id;
    this.editNoteText = note.text;
  }

  cancelEditNote(): void {
    this.editingNoteId = null;
    this.editNoteText = '';
  }

  saveEditNote(): void {
    if (!this.selectedStatementId || !this.editingNoteId || !this.editNoteText.trim()) return;
    this.commissionService.editNote(this.selectedStatementId, this.editingNoteId, this.editNoteText.trim()).subscribe({
      next: (res) => {
        this.selectedStatementNotes = res.notes || [];
        this.editingNoteId = null;
        this.editNoteText = '';
        this.loadStatements();
      },
      error: () => { this.error = 'Failed to edit note'; }
    });
  }
}
