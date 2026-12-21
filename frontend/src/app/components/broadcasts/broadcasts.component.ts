import { getAppTimezone } from '../../services/timezone.service';
import { Component, OnInit } from '@angular/core';
import { BroadcastService, Broadcast } from '../../services/broadcast.service';
import { AuthService } from '../../services/auth.service';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-broadcasts',
  templateUrl: './broadcasts.component.html',
  styleUrls: ['./broadcasts.component.css']
})
export class BroadcastsComponent implements OnInit {
  broadcasts: Broadcast[] = [];
  loading = false;
  loadError = false;
  failedImages = new Set<string>();
  page = 1;
  totalPages = 1;
  total = 0;
  selectedBroadcast: Broadcast | null = null;
  filter: 'all' | 'unread' = 'all';
  showNewAlert = false;
  newAlertCount = 0;

  constructor(
    private broadcastService: BroadcastService,
    private route: ActivatedRoute,
    private router: Router,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const broadcastId = params.get('open');
      if (broadcastId) {
        this.openBroadcastById(broadcastId);
      }
    });
    this.loadBroadcasts();
  }

  openBroadcastById(broadcastId: string): void {
    this.broadcastService.getBroadcast(broadcastId).subscribe({
      next: (res: any) => {
        const broadcast = res?.broadcast || res?.data?.broadcast;
        if (!broadcast) return;
        this.selectedBroadcast = {
          ...broadcast,
          isRead: true,
          postedBy: broadcast.postedBy || (broadcast.createdBy?.name || 'Admin')
        };
        this.broadcastService.refreshUnreadCount();
      },
      error: () => {
        // Ignore invalid/deleted IDs silently
      }
    });
  }

  loadBroadcasts(): void {
    this.loading = true;
    this.loadError = false;
    this.broadcastService.getBroadcasts(this.page).subscribe({
      next: (res: any) => {
        this.broadcasts = res?.broadcasts || res?.data?.broadcasts || [];
        const pagination = res?.pagination || res?.data?.pagination;
        this.totalPages = pagination?.pages || 1;
        this.total = pagination?.total || 0;
        this.loading = false;

        // Show pop-up alert if there are unread announcements
        const unread = this.broadcasts.filter(b => !b.isRead).length;
        if (unread > 0 && this.page === 1) {
          this.newAlertCount = unread;
          this.showNewAlert = true;
        }
      },
      error: () => {
        this.broadcasts = [];
        this.loadError = true;
        this.loading = false;
      }
    });
  }

  get unreadCount(): number { return this.broadcasts.filter(b => !b.isRead).length; }

  get shown(): Broadcast[] {
    return this.filter === 'unread' ? this.broadcasts.filter(b => !b.isRead) : this.broadcasts;
  }

  /** Newest item becomes the featured card on the first page of the full feed. */
  get featured(): Broadcast | null {
    return this.filter === 'all' && this.page === 1 && this.shown.length > 2 ? this.shown[0] : null;
  }

  get rest(): Broadcast[] {
    return this.featured ? this.shown.slice(1) : this.shown;
  }

  initial(b: Broadcast): string {
    return (b.postedBy || 'A').charAt(0).toUpperCase();
  }

  imageFailed(path: string): void {
    this.failedImages.add(path);
  }

  dismissAlert(): void {
    this.showNewAlert = false;
    // Mark all unread broadcasts as read on server
    const unread = this.broadcasts.filter(b => !b.isRead);
    unread.forEach(b => {
      this.broadcastService.getBroadcast(b._id).subscribe({
        next: () => {
          b.isRead = true;
        }
      });
    });
    this.broadcastService.refreshUnreadCount();
  }

  viewBroadcast(broadcast: Broadcast): void {
    this.selectedBroadcast = broadcast;
    // Mark as read on backend
    this.broadcastService.getBroadcast(broadcast._id).subscribe({
      next: () => {
        broadcast.isRead = true;
        this.broadcastService.refreshUnreadCount();
      }
    });
  }

  closeBroadcast(): void {
    this.selectedBroadcast = null;
    if (this.route.snapshot.queryParamMap.has('open')) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { open: null },
        queryParamsHandling: 'merge'
      });
    }
  }

  prevPage(): void {
    if (this.page > 1) { this.page--; this.loadBroadcasts(); }
  }

  nextPage(): void {
    if (this.page < this.totalPages) { this.page++; this.loadBroadcasts(); }
  }

  timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString('en-US', { timeZone: getAppTimezone() });
  }

  getImageUrl(imagePath: string): string {
    if (!imagePath) return '';
    if (imagePath.startsWith('http')) return imagePath;
    return `${environment.assetBase}${imagePath}`;
  }
}
