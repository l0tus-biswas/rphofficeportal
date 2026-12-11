import { Component, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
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

  /** Tool currently shown embedded in the page (never opened in a new tab). */
  activeTool: IpipelineTool | null = null;
  activeUrl: SafeResourceUrl | null = null;

  constructor(private ipipeline: IpipelineService, private sanitizer: DomSanitizer) {}

  ngOnInit(): void {
    this.ipipeline.getTools().subscribe({
      next: tools => { this.tools = tools; this.loading = false; },
      error: () => { this.error = 'Unable to load tools. Please try again.'; this.loading = false; }
    });
  }

  openTool(tool: IpipelineTool): void {
    this.activeTool = tool;
    this.activeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(tool.url);
  }

  closeTool(): void {
    this.activeTool = null;
    this.activeUrl = null;
  }
}
