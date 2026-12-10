import { Component, OnInit } from '@angular/core';
import { IpipelineService, IpipelineTool } from '../../../services/ipipeline.service';

@Component({
  selector: 'app-quotes-applications',
  templateUrl: './quotes-applications.component.html',
  styleUrls: ['./quotes-applications.component.css']
})
export class QuotesApplicationsComponent implements OnInit {
  tools: IpipelineTool[] = [];
  loading = true;
  error = '';

  constructor(private ipipeline: IpipelineService) {}

  ngOnInit(): void {
    this.ipipeline.getTools().subscribe({
      next: tools => { this.tools = tools; this.loading = false; },
      error: () => { this.error = 'Unable to load tools. Please try again.'; this.loading = false; }
    });
  }
}
