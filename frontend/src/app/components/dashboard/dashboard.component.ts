import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AuthService } from '../../services/auth.service';
import { AgentService } from '../../services/agent.service';
import { AdminService } from '../../services/admin.service';
import { LicensingService, LicensingProgress } from '../../services/licensing.service';
import { BrandingService, BrandingConfig } from '../../services/branding.service';
import { BroadcastService } from '../../services/broadcast.service';
import { Stats, User } from '../../models/user.model';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy {
  user: User | null = null;
  stats: Stats = {};
  loading = true;
  referralLink = '';
  today = new Date();
  showReferrerModal = false;
  licensingProgress: LicensingProgress | null = null;
  loadingLicensing = false;
  branding: BrandingConfig = { appName: 'RHP Office', appLogo: null };
  daysRemaining: number = 0;
  private timerInterval: any;
  private midnightTimeout: any;

  // Transient "Copied" confirmation for the referral card
  copied: 'link' | 'code' | null = null;
  private copiedTimeout: any;

  // Announcements (latest broadcasts, shown at the top of the dashboard)
  announcements: any[] = [];
  expandedAnnouncementId: string | null = null;

  // Welcome Message
  showWelcomeModal = false;
  welcomeTitle = '';
  welcomeMessage = '';
  welcomeVideoUrl = '';
  welcomeVideoEmbedUrl: SafeResourceUrl | null = null;
  welcomeVideoIsFile = false;
  welcomeImageUrl = '';
  welcomePdfUrl = '';

  constructor(
    public authService: AuthService,
    private agentService: AgentService,
    private adminService: AdminService,
    private licensingService: LicensingService,
    private brandingService: BrandingService,
    private broadcastService: BroadcastService,
    private router: Router,
    private http: HttpClient,
    private sanitizer: DomSanitizer
  ) { }

  /** Which role-specific home screen to render. */
  get view(): 'admin' | 'agent' | 'recruit' {
    if (this.authService.isAdmin()) return 'admin';
    if (this.authService.isAgent()) return 'agent';
    return 'recruit';
  }

  get unreadAlertCount(): number {
    return (this.stats.recentAlerts || []).filter(a => !a.isRead).length;
  }

  /** Admin "needs attention" items; only items with something to act on are returned. */
  get attentionItems(): { icon: string; label: string; count: number; link: string; tone: string }[] {
    const s = this.stats;
    const items = [
      { icon: 'bi-file-earmark-text', label: 'New applications (24h)', count: s.newApplications24h || 0, link: '/admin/apa-applications', tone: 'info' },
      { icon: 'bi-bell', label: 'Unread alerts', count: this.unreadAlertCount, link: '/notifications', tone: 'danger' },
      { icon: 'bi-person-exclamation', label: 'Unlicensed agents', count: s.unlicensedAgents || 0, link: '/admin/hierarchy', tone: 'warning' },
      { icon: 'bi-clipboard-check', label: 'Production submitted (24h)', count: s.newProductionSubmitted24h || 0, link: '/production', tone: 'info' }
    ];
    return items.filter(i => i.count > 0);
  }

  /** Compact launcher links, per role. */
  readonly adminLinks = [
    { label: 'Users', icon: 'bi-person-lines-fill', link: '/admin/users' },
    { label: 'Full hierarchy', icon: 'bi-diagram-3', link: '/admin/hierarchy' },
    { label: 'Applications', icon: 'bi-file-earmark-text', link: '/admin/apa-applications' },
    { label: 'Production', icon: 'bi-graph-up', link: '/production' },
    { label: 'ACA clients', icon: 'bi-heart-pulse', link: '/admin/aca-management' },
    { label: 'Training', icon: 'bi-mortarboard', link: '/admin/training' },
    { label: 'Billing', icon: 'bi-credit-card', link: '/admin/payments' },
    { label: 'Notifications', icon: 'bi-bell', link: '/notifications' }
  ];
  readonly agentLinks = [
    { label: 'My recruits', icon: 'bi-people', link: '/recruits' },
    { label: 'Downline tree', icon: 'bi-diagram-3', link: '/downline' },
    { label: 'My team', icon: 'bi-person-lines-fill', link: '/my-team' },
    { label: 'Production', icon: 'bi-graph-up', link: '/production' },
    { label: 'Commissions', icon: 'bi-cash-stack', link: '/commissions' },
    { label: 'Carriers', icon: 'bi-building', link: '/carriers' },
    { label: 'Training', icon: 'bi-book', link: '/training' },
    { label: 'Onboarding hub', icon: 'bi-folder2-open', link: '/onboarding-hub' },
    { label: 'Licensing', icon: 'bi-award', link: '/licensing' },
    { label: 'Announcements', icon: 'bi-megaphone', link: '/broadcasts' }
  ];
  readonly recruitLinks = [
    { label: 'Training', icon: 'bi-book', link: '/training' },
    { label: 'Licensing', icon: 'bi-award', link: '/licensing' },
    { label: 'Onboarding hub', icon: 'bi-folder2-open', link: '/onboarding-hub' },
    { label: 'My profile', icon: 'bi-person', link: '/profile' }
  ];

  get quickLinks() {
    return this.view === 'admin' ? this.adminLinks : this.view === 'agent' ? this.agentLinks : this.recruitLinks;
  }

  /** Leaderboard tab (personal vs team). */
  leaderboardTab: 'personal' | 'team' = 'personal';

  readonly licensingStepDefs: { key: string; label: string }[] = [
    { key: 'preLicenseCourse', label: 'Pre-license course' },
    { key: 'stateExam', label: 'State exam' },
    { key: 'fingerprinting', label: 'Fingerprinting' },
    { key: 'diceApplication', label: 'DICE application' },
    { key: 'stateAppointment', label: 'State appointment' }
  ];

  get licensingSteps(): { label: string; done: boolean }[] {
    const c: any = this.licensingProgress?.checklist;
    return this.licensingStepDefs.map(d => ({ label: d.label, done: !!c?.[d.key]?.completed }));
  }

  get licensingPercent(): number {
    return this.licensingProgress?.completionPercentage || 0;
  }

  get licensingTone(): string {
    return this.daysRemaining <= 10 ? 'danger' : this.daysRemaining <= 20 ? 'warning' : 'success';
  }

  /** Role-aware one-liner under the greeting. */
  get subtitle(): string {
    const v = this.view;
    if (v === 'admin') return 'What needs you today, and how the business is moving.';
    if (v === 'agent') return 'Your progress, your next best step, and what your team is up to.';
    return 'Finish your onboarding to get appointed and start producing.';
  }

  /** Alert chip tone for the activity/alert feeds. */
  alertTone(type: string): string {
    if (/rejected/.test(type)) return 'danger';
    if (/approved|in_force/.test(type)) return 'success';
    if (/edit|production_submitted|promotion/.test(type)) return 'warning';
    return 'info';
  }

  /** Maps a backend colour name to a soft tone for activity icons. */
  activityTone(color: string): string {
    return ['success', 'danger', 'warning', 'info'].includes(color) ? color : 'neutral';
  }

  get firstName(): string {
    const n = (this.user?.name || '').trim();
    return n ? n.split(/\s+/)[0] : 'there';
  }

  get greeting(): string {
    const hr = new Date().getHours();
    return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  }

  ngOnInit(): void {
    this.user = this.authService.getCurrentUser();
    
    // Load branding
    this.brandingService.branding$.subscribe(branding => {
      this.branding = branding;
    });
    
    this.loadStats();
    this.generateReferralLink();
    this.loadLicensingProgress();
    this.loadWelcomeMessage();
    this.loadAnnouncements();
  }

  loadAnnouncements(): void {
    this.broadcastService.getBroadcasts(1, 3).subscribe({
      next: (res: any) => {
        this.announcements = res?.broadcasts ?? res?.data?.broadcasts ?? [];
      },
      error: () => { this.announcements = []; }
    });
  }

  toggleAnnouncement(a: any): void {
    const opening = this.expandedAnnouncementId !== a._id;
    this.expandedAnnouncementId = opening ? a._id : null;
    // Opening an unread announcement marks it as read (same call the announcements page makes)
    if (opening && !a.isRead) {
      this.broadcastService.getBroadcast(a._id).subscribe({
        next: () => {
          a.isRead = true;
          this.broadcastService.refreshUnreadCount();
        },
        error: () => { /* leave as unread */ }
      });
    }
  }

  openAnnouncementLink(link: string): void {
    if (/^https?:\/\//i.test(link)) {
      window.open(link, '_blank', 'noopener');
    } else {
      this.router.navigateByUrl(link);
    }
  }

  getAnnouncementImageUrl(imagePath: string): string {
    if (!imagePath) return '';
    return imagePath.startsWith('http') ? imagePath : `${environment.assetBase}${imagePath}`;
  }

  loadWelcomeMessage(): void {
    if (!this.authService.isAgent() || this.authService.isAdmin()) return;
    this.http.get<any>(`${environment.apiUrl}/agent/welcome-message`).subscribe({
      next: (res) => {
        if (res.show) {
          this.welcomeTitle = res.title || '';
          this.welcomeMessage = res.message || '';
          this.welcomeVideoUrl = res.videoUrl || '';
          this.setWelcomeVideo(this.welcomeVideoUrl);
          this.welcomeImageUrl = res.imageUrl || '';
          this.welcomePdfUrl = res.pdfUrl || '';
          this.showWelcomeModal = true;
        }
      },
      error: () => {}
    });
  }

  /**
   * Normalizes any pasted video link into something that actually plays inside
   * the popup. Handles YouTube watch/short/embed URLs, Vimeo, Loom, and direct
   * video files (mp4/webm/etc). Without this, pasting a normal YouTube "watch"
   * URL into an iframe produces a blank/broken area (YouTube blocks watch pages
   * from being framed).
   */
  setWelcomeVideo(rawUrl: string): void {
    this.welcomeVideoEmbedUrl = null;
    this.welcomeVideoIsFile = false;

    const url = (rawUrl || '').trim();
    if (!url) return;

    // Direct video file → play with native <video> element
    if (/\.(mp4|webm|ogg|ogv|mov|m4v)(\?.*)?$/i.test(url)) {
      this.welcomeVideoIsFile = true;
      this.welcomeVideoEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
      return;
    }

    let embedUrl = url;

    // YouTube: watch (?v=), short (youtu.be/), or already-embed URL
    const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (ytMatch) {
      embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`;
    } else {
      // Loom share URL
      const loomMatch = url.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/);
      if (loomMatch) {
        embedUrl = `https://www.loom.com/embed/${loomMatch[1]}`;
      } else {
        // Vimeo
        const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
        if (vimeoMatch) {
          embedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
        }
        // Any other URL: use as-is in the iframe
      }
    }

    this.welcomeVideoEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
  }

  dismissWelcomeMessage(): void {
    this.showWelcomeModal = false;
    this.http.post<any>(`${environment.apiUrl}/agent/welcome-message/dismiss`, {}).subscribe();
  }

  loadLicensingProgress(): void {
    if (!this.user?._id || this.authService.isAdmin()) return;
    
    this.loadingLicensing = true;
    this.licensingService.getLicensingProgress(this.user._id).subscribe({
      next: (progress) => {
        this.licensingProgress = progress;
        this.loadingLicensing = false;
        this.startDaysRemainingTimer();
      },
      error: () => {
        this.loadingLicensing = false;
      }
    });
  }

  startDaysRemainingTimer(): void {
    // Don't show timer if user is already licensed (answered "Yes" and selected any license type)
    if (!this.licensingProgress?.licensingDeadline || 
        this.licensingProgress?.isLicensed ||
        this.hasExistingLicense()) {
      this.daysRemaining = 0;
      return;
    }

    // Calculate immediately
    this.calculateDaysRemaining();

    // Calculate milliseconds until next midnight Eastern Time
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    // Update at midnight, then every 24 hours
    if (this.midnightTimeout) clearTimeout(this.midnightTimeout);
    this.midnightTimeout = setTimeout(() => {
      this.calculateDaysRemaining();
      this.timerInterval = setInterval(() => {
        this.calculateDaysRemaining();
      }, 86400000); // 24 hours = 86400000ms
    }, msUntilMidnight);
  }

  calculateDaysRemaining(): void {
    if (!this.licensingProgress?.licensingDeadline || 
        this.licensingProgress?.isLicensed ||
        this.hasExistingLicense()) {
      this.daysRemaining = 0;
      return;
    }

    // Calculate days from start of today to deadline
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const deadline = new Date(this.licensingProgress.licensingDeadline);
    deadline.setHours(0, 0, 0, 0);
    const diffTime = deadline.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    this.daysRemaining = diffDays > 0 ? diffDays : 0;
  }

  hasExistingLicense(): boolean {
    // If user answered "Yes" to currently licensed and selected any license type, hide timer
    return (this.licensingProgress?.licenseTypes?.length || 0) > 0;
  }

  // Licensed via a self-reported / pre-existing license rather than by completing
  // RHP's internal pipeline (no pipeline-completion date). Keeps the dashboard
  // message honest — they didn't "complete all licensing requirements".
  isSelfReportedLicense(): boolean {
    return !!this.licensingProgress?.isLicensed && !this.licensingProgress?.licenseObtainedDate;
  }

  ngOnDestroy(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    if (this.midnightTimeout) {
      clearTimeout(this.midnightTimeout);
    }
    if (this.copiedTimeout) {
      clearTimeout(this.copiedTimeout);
    }
  }

  getDaysRemainingColor(days: number): string {
    if (days <= 10) return 'text-danger';
    if (days <= 20) return 'text-warning';
    return 'text-success';
  }

  getDaysRemainingBadgeClass(days: number): string {
    if (days <= 10) return 'bg-danger';
    if (days <= 20) return 'bg-warning text-dark';
    return 'bg-success';
  }

  getLevelDisplay(level: string | undefined): string {
    if (!level) return 'Associate';
    return level.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  }

  loadStats(): void {
    if (this.authService.isAdmin()) {
      this.adminService.getStats().subscribe({
        next: (response) => {
          this.stats = response.stats;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        }
      });
    } else if (this.authService.isAgent()) {
      this.agentService.getStats().subscribe({
        next: (response) => {
          this.stats = response.stats;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        }
      });
    } else {
      this.loading = false;
    }
  }

  generateReferralLink(): void {
    const referralCode = this.user?.referralCode;
    if (referralCode) {
      this.referralLink = `${window.location.origin}/apply?ref=${referralCode}`;
    } else {
    }
  }

  copyReferralLink(): void {
    this.copyToClipboard(this.referralLink, 'link');
  }

  copyReferralCode(): void {
    const referralCode = this.user?.referralCode;
    if (referralCode) {
      this.copyToClipboard(referralCode, 'code');
    }
  }

  private copyToClipboard(text: string, kind: 'link' | 'code'): void {
    const done = () => {
      this.copied = kind;
      if (this.copiedTimeout) clearTimeout(this.copiedTimeout);
      this.copiedTimeout = setTimeout(() => { this.copied = null; }, 2000);
    };
    navigator.clipboard.writeText(text).then(done, () => { /* clipboard unavailable */ });
  }

  showReferrerInfo(): void {
    this.showReferrerModal = true;
  }

  closeReferrerInfo(): void {
    this.showReferrerModal = false;
  }

  // §25.6 — Navigate to a section when clicking a metric card
  navigateTo(route: string): void {
    this.router.navigateByUrl(route);
  }

  // §25.3 — Time ago display for activity feed
  timeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return `${Math.floor(diffHrs / 24)}d ago`;
  }

  // §25.5 — Alert type badge
  getAlertBadgeClass(type: string): string {
    const map: { [key: string]: string } = {
      'apa_submitted': 'bg-info',
      'apa_approved': 'bg-success',
      'apa_rejected': 'bg-danger',
      'apa_edit_requested': 'bg-warning text-dark',
      'apa_edited': 'bg-info',
      'new_agent_registered': 'bg-primary',
      'production_submitted': 'bg-warning text-dark',
      'production_in_force': 'bg-success',
      'promotion_eligible': 'bg-info',
      'carrier_contract_requested': 'bg-secondary',
      'document_submitted': 'bg-primary',
      'admin_broadcast': 'bg-dark',
      'system_announcement': 'bg-dark'
    };
    return map[type] || 'bg-secondary';
  }
}
