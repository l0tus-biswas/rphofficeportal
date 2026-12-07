import { Component, OnInit } from '@angular/core';
import { IpipelineService } from '../../../services/ipipeline.service';

@Component({
  selector: 'app-ipipeline-admin',
  templateUrl: './ipipeline-admin.component.html'
})
export class IpipelineAdminComponent implements OnInit {
  link: { name: string; url: string } | null = null;
  loading = true;
  error = '';

  constructor(private ipipeline: IpipelineService) {}

  ngOnInit(): void {
    this.ipipeline.getAdminLink().subscribe({
      next: link => { this.link = link; this.loading = false; },
      error: () => { this.error = 'Access denied.'; this.loading = false; }
    });
  }
}
