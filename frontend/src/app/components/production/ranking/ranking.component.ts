import { Component, OnInit } from '@angular/core';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { ProductionService, RankingEntry } from '../../../services/production.service';

@Component({
  selector: 'app-ranking',
  templateUrl: './ranking.component.html',
  styleUrls: ['./ranking.component.css']
})
export class RankingComponent implements OnInit {
  ranking: RankingEntry[] = [];
  rankingSortBy = 'premium';
  rankingWindow = 0;
  rankingLoading = false;
  sorts = [{ key: 'premium', label: 'Premium' }, { key: 'policies', label: 'Policies' }, { key: 'members', label: 'Members' }];
  windows = [{ key: 30, label: '30d' }, { key: 90, label: '90d' }, { key: 180, label: '6mo' }, { key: 365, label: '12mo' }, { key: 0, label: 'All time' }];
  columns: DtColumn[] = [
    { key: 'rank', label: '#', type: 'number', align: 'start', width: '70px' },
    { key: 'agent', label: 'Agent', value: (r: any) => r.agentName + ' ' + (r.agentEmail || '') },
    { key: 'totalPremium', label: 'Total premium', type: 'currency' },
    { key: 'totalPolicies', label: 'Policies', type: 'number' },
    { key: 'totalMembers', label: 'Members', type: 'number' },
    { key: 'inForceCount', label: 'In force', type: 'number' },
    { key: 'inForcePremium', label: 'In-force premium', type: 'currency' }
  ];

  get top3(): RankingEntry[] { return this.ranking.slice(0, 3); }
  metric(r: any): string {
    if (this.rankingSortBy === 'policies') return r.totalPolicies + ' policies';
    if (this.rankingSortBy === 'members') return r.totalMembers + ' members';
    return this.formatCurrency(r.totalPremium);
  }

  constructor(private productionService: ProductionService) {}

  ngOnInit(): void {
    this.loadRanking();
  }

  loadRanking(): void {
    this.rankingLoading = true;
    this.productionService.getRanking(this.rankingSortBy, this.rankingWindow).subscribe({
      next: (data) => { this.ranking = data.ranking; this.rankingLoading = false; },
      error: () => { this.rankingLoading = false; }
    });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  }
}
