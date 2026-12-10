import { Component, OnInit } from '@angular/core';
import { AdminService } from '../../../services/admin.service';

interface TreeNode {
  _id: string;
  name: string;
  email: string;
  role: string;
  level?: string;
  referralCode?: string;
  isActive: boolean;
  isLicensed?: boolean;
  createdAt: string;
  children: TreeNode[];
  expanded?: boolean;
  treeLevel?: number;
}

@Component({
  selector: 'app-hierarchy',
  templateUrl: './hierarchy.component.html',
  styleUrls: ['./hierarchy.component.css']
})
export class HierarchyComponent implements OnInit {
  hierarchy: TreeNode[] = [];
  flattenedHierarchy: TreeNode[] = [];
  loading = false;
  error = '';
  searchTerm = '';

  // ── Org explorer state ──────────────────────────────────
  view: 'org' | 'tree' = 'org';
  focus: TreeNode | null = null;          // null = the whole organisation
  chain: TreeNode[] = [];                 // ancestors of focus, root → parent
  chainExpanded = false;
  reportLimit = 24;
  orgQuery = '';
  searchOpen = false;
  copied = false;
  private history: (string | null)[] = [null];
  private historyIdx = 0;
  private byId = new Map<string, TreeNode>();
  private parentOf = new Map<string, TreeNode | null>();
  private downline = new Map<string, number>();
  
  // Statistics (from server)
  totalUsers = 0;
  totalAdmins = 0;
  totalAgents = 0;
  totalLicensed = 0;
  totalUnlicensed = 0;
  maxDepth = 0;

  // Role edit state
  editingRole: string | null = null;
  savingRole = false;

  constructor(private adminService: AdminService) { }

  ngOnInit(): void {
    this.loadHierarchy();
  }

  loadHierarchy(): void {
    this.loading = true;
    this.error = '';
    
    this.adminService.getHierarchy().subscribe({
      next: (response: any) => {
        this.hierarchy = response.hierarchy || [];
        // Use server-computed counts if available
        if (response.counts) {
          this.totalUsers = response.counts.totalUsers || 0;
          this.totalAdmins = response.counts.totalAdmins || 0;
          this.totalAgents = response.counts.totalAgents || 0;
          this.totalLicensed = response.counts.totalLicensed || 0;
          this.totalUnlicensed = response.counts.totalUnlicensed || 0;
        } else {
          this.calculateStatistics(this.hierarchy);
        }
        this.flattenHierarchy();
        this.indexTree();
        this.loading = false;
      },
      error: (error: any) => {
        this.error = error.error?.message || 'Failed to load hierarchy';
        this.loading = false;
      }
    });
  }

  calculateStatistics(nodes: TreeNode[], depth: number = 0): void {
    nodes.forEach(node => {
      this.totalUsers++;
      if (node.role === 'admin') this.totalAdmins++;
      else {
        this.totalAgents++;
        if (node.isLicensed) this.totalLicensed++;
        else this.totalUnlicensed++;
      }
      
      if (depth > this.maxDepth) this.maxDepth = depth;
      
      if (node.children && node.children.length > 0) {
        this.calculateStatistics(node.children, depth + 1);
      }
    });
  }

  flattenHierarchy(): void {
    this.flattenedHierarchy = [];
    const flatten = (nodes: TreeNode[], level: number = 0) => {
      nodes.forEach(node => {
        node.treeLevel = level;
        node.expanded = level < 2;
        this.flattenedHierarchy.push(node);
        if (node.children && node.children.length > 0) {
          flatten(node.children, level + 1);
        }
      });
    };
    flatten(this.hierarchy);
  }

  toggleNode(node: TreeNode): void {
    node.expanded = !node.expanded;
  }

  shouldShowNode(node: TreeNode): boolean {
    if (this.searchTerm) {
      return node.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
             node.email.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
             (node.referralCode ? node.referralCode.toLowerCase().includes(this.searchTerm.toLowerCase()) : false);
    }
    
    let parent = this.findParent(node);
    while (parent) {
      if (!parent.expanded) return false;
      parent = this.findParent(parent);
    }
    return true;
  }

  findParent(node: TreeNode): TreeNode | null {
    const findInNodes = (nodes: TreeNode[], target: TreeNode): TreeNode | null => {
      for (const n of nodes) {
        if (n.children && n.children.includes(target)) {
          return n;
        }
        if (n.children) {
          const found = findInNodes(n.children, target);
          if (found) return found;
        }
      }
      return null;
    };
    return findInNodes(this.hierarchy, node);
  }

  expandAll(): void {
    this.flattenedHierarchy.forEach(node => node.expanded = true);
  }

  collapseAll(): void {
    this.flattenedHierarchy.forEach(node => node.expanded = false);
  }

  // Role display: show actual role with licensing status (§21.3)
  getDisplayRole(node: TreeNode): string {
    if (node.role === 'admin') return 'Admin';
    return 'Agent';
  }

  getRoleBadgeClass(node: TreeNode): string {
    if (node.role === 'admin') return 'chip-danger';
    return 'chip-info';
  }

  getLicenseBadgeClass(node: TreeNode): string {
    if (node.role === 'admin') return '';
    return node.isLicensed ? 'chip-success' : 'chip-warning';
  }

  getLicenseLabel(node: TreeNode): string {
    if (node.role === 'admin') return '';
    return node.isLicensed ? 'Licensed' : 'Unlicensed';
  }

  getIndentation(level: number): string {
    return `${level * 30}px`;
  }

  hasChildren(node: TreeNode): boolean {
    return node.children && node.children.length > 0;
  }

  // Role management (§21.2)
  startEditRole(node: TreeNode): void {
    this.editingRole = node._id;
  }

  cancelEditRole(): void {
    this.editingRole = null;
  }

  toggleRole(node: TreeNode): void {
    const newRole = node.role === 'admin' ? 'agent' : 'admin';
    this.savingRole = true;
    this.adminService.updateUser(node._id, { role: newRole }).subscribe({
      next: () => {
        node.role = newRole;
        this.editingRole = null;
        this.savingRole = false;
        // Recalculate counts
        this.totalUsers = 0;
        this.totalAdmins = 0;
        this.totalAgents = 0;
        this.totalLicensed = 0;
        this.totalUnlicensed = 0;
        this.maxDepth = 0;
        this.calculateStatistics(this.hierarchy);
      },
      error: (err: any) => {
        this.error = err.error?.message || 'Failed to update role';
        this.editingRole = null;
        this.savingRole = false;
      }
    });
  }

  exportHierarchy(): void {
    const dataStr = JSON.stringify(this.hierarchy, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = `hierarchy-${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  }

  // ════════════ Org explorer (Teams-style) ════════════
  private indexTree(): void {
    this.byId.clear(); this.parentOf.clear(); this.downline.clear();
    const walk = (nodes: TreeNode[], parent: TreeNode | null): number => {
      let total = 0;
      for (const n of nodes) {
        this.byId.set(n._id, n);
        this.parentOf.set(n._id, parent);
        const below = n.children?.length ? walk(n.children, n) : 0;
        this.downline.set(n._id, below);
        total += 1 + below;
      }
      return total;
    };
    walk(this.hierarchy, null);
    this.setFocus(this.focus && this.byId.has(this.focus._id) ? this.byId.get(this.focus._id)! : null, false);
  }

  get reports(): TreeNode[] {
    const list = this.focus ? (this.focus.children || []) : this.hierarchy;
    return [...list].sort((a, b) => (this.downlineOf(b) - this.downlineOf(a)) || a.name.localeCompare(b.name));
  }
  get visibleReports(): TreeNode[] { return this.reports.slice(0, this.reportLimit); }

  /** Ancestors shown in the chain: all, or the last 2 behind a "Show N more" pill. */
  get shownChain(): TreeNode[] { return this.chainExpanded || this.chain.length <= 2 ? this.chain : this.chain.slice(-2); }
  get hiddenChainCount(): number { return this.chainExpanded || this.chain.length <= 2 ? 0 : this.chain.length - 2; }

  downlineOf(n: TreeNode | null): number { return n ? (this.downline.get(n._id) || 0) : this.totalUsers; }
  depthBelow(n: TreeNode): number {
    const d = (x: TreeNode): number => (x.children?.length ? 1 + Math.max(...x.children.map(d)) : 0);
    return d(n);
  }

  setFocus(node: TreeNode | null, push = true): void {
    this.focus = node;
    this.chain = [];
    let p = node ? this.parentOf.get(node._id) || null : null;
    while (p) { this.chain.unshift(p); p = this.parentOf.get(p._id) || null; }
    this.chainExpanded = false;
    this.reportLimit = 24;
    this.editingRole = null;
    if (push) {
      this.history = this.history.slice(0, this.historyIdx + 1);
      this.history.push(node ? node._id : null);
      this.historyIdx = this.history.length - 1;
    }
  }
  focusOn(node: TreeNode | null): void { this.setFocus(node); this.orgQuery = ''; this.searchOpen = false; }
  get canBack(): boolean { return this.historyIdx > 0; }
  get canForward(): boolean { return this.historyIdx < this.history.length - 1; }
  goBack(): void { if (this.canBack) { this.historyIdx--; this.restore(); } }
  goForward(): void { if (this.canForward) { this.historyIdx++; this.restore(); } }
  private restore(): void {
    const id = this.history[this.historyIdx];
    this.setFocus(id ? this.byId.get(id) || null : null, false);
  }

  get searchResults(): TreeNode[] {
    const q = this.orgQuery.trim().toLowerCase();
    if (!q) return [];
    return this.flattenedHierarchy.filter(n =>
      n.name.toLowerCase().includes(q) || n.email.toLowerCase().includes(q) || (n.referralCode || '').toLowerCase().includes(q)).slice(0, 8);
  }
  uplineOf(n: TreeNode): string { const p = this.parentOf.get(n._id); return p ? p.name : 'Top of organisation'; }

  initials(n: TreeNode): string {
    const parts = (n.name || '?').trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  tone(n: TreeNode): string {
    let h = 0; for (const c of n._id || n.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return 'tone-' + (h % 5);
  }
  subtitle(n: TreeNode): string {
    if (n.role === 'admin') return 'Administrator';
    return (n.level ? n.level.replace(/-/g, ' ') + ' · ' : '') + (n.isLicensed ? 'Licensed' : 'Unlicensed');
  }
  copyCode(n: TreeNode): void {
    if (!n.referralCode || !navigator.clipboard) return;
    navigator.clipboard.writeText(n.referralCode).then(() => { this.copied = true; setTimeout(() => (this.copied = false), 1600); });
  }
  trackNode = (_: number, n: TreeNode) => n._id;
}
