import { Component, ElementRef, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { PromotionService, PromotionTrackerData, PromotionLevel } from '../../../services/promotion.service';

@Component({
  selector: 'app-promotion-tracker',
  templateUrl: './promotion-tracker.component.html',
  styleUrls: ['./promotion-tracker.component.css']
})
export class PromotionTrackerComponent implements OnInit {
  data: PromotionTrackerData | null = null;
  allLevels: PromotionLevel[] = [];
  loading = true;
  error = '';

  windowOptions = [
    { label: '1 Month',   value: 30  },
    { label: '2 Months',  value: 60  },
    { label: '3 Months',  value: 90  },
    { label: '4 Months',  value: 120 },
    { label: '5 Months',  value: 150 },
    { label: '6 Months',  value: 180 },
    { label: '7 Months',  value: 210 },
    { label: '8 Months',  value: 240 },
    { label: '9 Months',  value: 270 },
    { label: '10 Months', value: 300 },
    { label: '11 Months', value: 330 },
    { label: '12 Months', value: 365 }
  ];
  selectedWindow = 30;

  constructor(private promotionService: PromotionService, private host: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    this.loadTracker();
  }

  loadTracker(): void {
    this.loading = true;
    this.error = '';
    forkJoin({
      tracker: this.promotionService.getTrackerData(this.selectedWindow),
      levels:  this.promotionService.getLevels()
    }).subscribe({
      next: (res: any) => {
        this.data      = res.tracker.data || res.tracker;
        this.allLevels = (res.levels.data || res.levels).levels || [];
        this.loading   = false;
        // Bring the current level into view on narrow screens once the ladder has rendered
        setTimeout(() => {
          const rail = this.host.nativeElement.querySelector('.ladder') as HTMLElement | null;
          const cur = this.host.nativeElement.querySelector('.rung.current') as HTMLElement | null;
          if (!rail) return;
          if (cur) rail.scrollTo({ left: Math.max(0, cur.offsetLeft - rail.clientWidth / 2 + cur.clientWidth / 2), behavior: 'smooth' });
          this.updateFades(rail);
          setTimeout(() => this.updateFades(rail), 700);
        }, 150);
      },
      error: (err: any) => {
        this.error   = err?.error?.message || 'Failed to load promotion data.';
        this.loading = false;
      }
    });
  }

  onWindowChange(): void { this.loadTracker(); }

  /** Arrow state for Producer Track strip */
  arrowClassProducer(level: PromotionLevel): string {
    if (!this.data) return 'future';
    const currentRank = this.data.currentLevel.rank;
    const nextRank    = this.data.nextLevel?.rank ?? -1;
    if (level.rank < currentRank)   return 'completed';
    if (level.rank === currentRank) return 'current';
    if (level.rank === nextRank)    return this.data.producerMet ? 'next-ready' : 'next-pending';
    return 'future';
  }

  /** Arrow state for Builder Track strip */
  arrowClassBuilder(level: PromotionLevel): string {
    if (!this.data) return 'future';
    const currentRank = this.data.currentLevel.rank;
    const nextRank    = this.data.nextLevel?.rank ?? -1;
    if (level.rank < currentRank)   return 'completed';
    if (level.rank === currentRank) return 'current';
    if (level.rank === nextRank)    return this.data.builderMet ? 'next-ready' : 'next-pending';
    return 'future';
  }

  /** Single ladder state: the next level is "ready" once the overall promotion threshold is met. */
  fadeL = false;
  fadeR = false;

  updateFades(el: HTMLElement): void {
    this.fadeL = el.scrollLeft > 8;
    this.fadeR = el.scrollLeft + el.clientWidth < el.scrollWidth - 8;
  }

  /** Index of the current level in the ladder (0-based). */
  get currentIndex(): number {
    if (!this.data) return 0;
    const i = this.allLevels.findIndex(l => l.rank === this.data!.currentLevel.rank);
    return Math.max(0, i);
  }

  /**
   * How far the rail is filled, as a % of its length: all completed steps plus the real progress
   * made toward the next level (best of the Producer / Builder tracks).
   */
  get railFill(): number {
    const n = this.allLevels.length;
    if (!this.data || n < 2) return 0;
    const toNext = this.data.nextLevel
      ? Math.min(100, Math.max(this.data.producer?.progressPercent || 0, this.data.builder?.premiumProgress || 0)) / 100
      : 0;
    return Math.min(100, ((this.currentIndex + toNext) / (n - 1)) * 100);
  }

  stepClass(level: PromotionLevel): string {
    if (!this.data) return 'future';
    const currentRank = this.data.currentLevel.rank;
    const nextRank    = this.data.nextLevel?.rank ?? -1;
    if (level.rank < currentRank)   return 'completed';
    if (level.rank === currentRank) return 'current';
    if (level.rank === nextRank)    return this.data.promotionReady ? 'next-ready' : 'next-pending';
    return 'future';
  }

  /** Skip multiplier from the backend (fast-track level first, then skipInfo), default 1.4 */
  get skipMultiplier(): number {
    return this.data?.fastTrack?.skipMultiplier || this.data?.skipInfo?.skipMultiplier || 1.4;
  }

  /** Builder leg cap percent from the backend, default 50 */
  get skipLegCapPercent(): number {
    return this.data?.fastTrack?.skipLegCapPercent || this.data?.skipInfo?.skipLegCapPercent || 50;
  }

  formatCurrency(amount: number): string {
    return '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  formatLevel(name: string): string {
    return name.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  progressColor(pct: number): string {
    if (pct >= 100) return 'success';
    if (pct >= 60)  return 'primary';
    if (pct >= 30)  return 'warning';
    return 'danger';
  }
}
