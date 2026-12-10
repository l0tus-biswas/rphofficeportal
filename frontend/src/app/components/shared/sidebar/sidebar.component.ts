import { Component, OnInit, OnDestroy } from '@angular/core';
import { AuthService } from '../../../services/auth.service';
import { BrandingService, BrandingConfig } from '../../../services/branding.service';
import { NotificationService } from '../../../services/notification.service';
import { BroadcastService } from '../../../services/broadcast.service';
import { IpipelineService } from '../../../services/ipipeline.service';
import { LayoutService } from '../../../services/layout.service';
import { Router, NavigationEnd } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { NavGroup, NavItem, USER_NAV, ADMIN_NAV } from './nav.config';

const GROUPS_KEY = 'rhp.nav.groups';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit, OnDestroy {
  branding: BrandingConfig = { appName: 'RHP Office', appLogo: null };
  unreadCount: number = 0;
  unreadBroadcasts: number = 0;
  logoFailed = false;
  collapsed = false;
  mobileOpen = false;
  private layoutSubs: Subscription[] = [];
  private routeSub?: Subscription;
  readonly userGroups: NavGroup[] = USER_NAV;
  readonly adminGroups: NavGroup[] = ADMIN_NAV;
  private openState: Record<string, boolean> = this.loadOpenState();
  ipipelineAdminAllowed = false;
  private userSub?: Subscription;
  private brandingSub?: Subscription;
  private unreadSub?: Subscription;
  private broadcastSub?: Subscription;

  constructor(
    public authService: AuthService,
    private brandingService: BrandingService,
    private notificationService: NotificationService,
    private broadcastService: BroadcastService,
    private ipipelineService: IpipelineService,
    public layout: LayoutService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.openActiveGroup(this.router.url);
    this.routeSub = this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: any) => this.openActiveGroup(e.urlAfterRedirects || e.url));
    this.layoutSubs.push(
      this.layout.collapsed$.subscribe(c => (this.collapsed = c)),
      this.layout.mobileOpen$.subscribe(o => (this.mobileOpen = o))
    );
    this.brandingSub = this.brandingService.branding$.subscribe(b => {
      this.branding = b;
      this.logoFailed = false; // reset on each branding update
    });
    // UI hint only; the backend enforces access independently.
    this.userSub = this.authService.currentUser$.subscribe(user => {
      this.ipipelineAdminAllowed = false;
      if (user && user.role === 'admin') {
        this.ipipelineService.hasAdminAccess().subscribe(a => (this.ipipelineAdminAllowed = a));
      }
    });
    if (this.authService.isLoggedIn()) {
      this.unreadSub = this.notificationService.unreadCount$.subscribe(c => (this.unreadCount = c));
      this.notificationService.refreshUnreadCount();
      this.broadcastSub = this.broadcastService.unreadCount$.subscribe(c => (this.unreadBroadcasts = c));
      this.broadcastService.refreshUnreadCount();
    }
  }

  ngOnDestroy(): void {
    this.brandingSub?.unsubscribe();
    this.unreadSub?.unsubscribe();
    this.broadcastSub?.unsubscribe();
    this.userSub?.unsubscribe();
  }

  // ── Navigation helpers ──────────────────────────────────
  visibleItems(group: NavGroup): NavItem[] {
    return group.items.filter(i => this.canSee(i));
  }

  private canSee(item: NavItem): boolean {
    const a = this.authService;
    switch (item.when) {
      case 'agent': return a.isAgent();
      case 'agentNotAdmin': return a.isAgent() && !a.isAdmin();
      case 'notAdmin': return !a.isAdmin();
      case 'ipipeline': return this.ipipelineAdminAllowed;
      default: return true;
    }
  }

  /** Defaults: members see their groups open; admins see Workspace open and admin groups closed until visited. */
  isOpen(g: NavGroup): boolean {
    if (g.id in this.openState) return this.openState[g.id];
    // Admins land on Administration: keep personal groups tucked away except Workspace.
    if (g.id.startsWith('a-')) return false;
    return this.authService.isAdmin() ? g.id === 'workspace' : true;
  }

  toggleGroup(g: NavGroup): void {
    this.openState[g.id] = !this.isOpen(g);
    this.saveOpenState();
  }

  private openActiveGroup(url: string): void {
    const path = url.split(/[?#]/)[0];
    for (const g of [...this.userGroups, ...this.adminGroups]) {
      if (g.items.some(i => path === i.route || path.startsWith(i.route + '/'))) {
        if (!this.isOpen(g)) { this.openState[g.id] = true; this.saveOpenState(); }
        return;
      }
    }
  }

  private loadOpenState(): Record<string, boolean> {
    try { return JSON.parse(localStorage.getItem(GROUPS_KEY) || '{}'); } catch { return {}; }
  }

  private saveOpenState(): void {
    try { localStorage.setItem(GROUPS_KEY, JSON.stringify(this.openState)); } catch { /* storage unavailable */ }
  }

  trackById = (_: number, g: NavGroup) => g.id;
  trackByRoute = (_: number, i: NavItem) => i.route;

  logout(): void {
    this.authService.logout();
    window.location.href = '/login';
  }

  get initials(): string {
    const parts = (this.currentUser?.name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  get currentUser() {
    return this.authService.getCurrentUser();
  }
}
