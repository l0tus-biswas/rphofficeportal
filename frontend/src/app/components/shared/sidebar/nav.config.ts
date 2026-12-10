/** Single source of truth for sidebar navigation. */
export type NavRule = 'agent' | 'agentNotAdmin' | 'notAdmin' | 'ipipeline';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  when?: NavRule;
  badge?: 'broadcasts';
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const USER_NAV: NavGroup[] = [
  { id: 'workspace', label: 'Workspace', items: [
    { label: 'Dashboard', icon: 'bi-speedometer2', route: '/dashboard' },
    { label: 'My Team', icon: 'bi-people-fill', route: '/my-team', when: 'agent' },
    { label: 'Quotes & Applications', icon: 'bi-lightning-charge', route: '/quotes-applications', when: 'agent' },
    { label: 'Production', icon: 'bi-graph-up', route: '/production' },
  ]},
  { id: 'growth', label: 'Growth', items: [
    { label: 'My Onboarding', icon: 'bi-file-earmark-check', route: '/onboarding' },
    { label: 'Onboarding Docs', icon: 'bi-folder2-open', route: '/onboarding-hub', when: 'agentNotAdmin' },
    { label: 'Training Materials', icon: 'bi-book', route: '/training' },
    { label: 'Licensing', icon: 'bi-award', route: '/licensing' },
    { label: 'ExamFX Progress', icon: 'bi-mortarboard', route: '/examfx-progress' },
  ]},
  { id: 'business', label: 'Business', items: [
    { label: 'Carriers', icon: 'bi-building-fill', route: '/carriers', when: 'agentNotAdmin' },
    { label: 'My Commissions', icon: 'bi-cash-coin', route: '/commissions', when: 'agentNotAdmin' },
    { label: 'Billing', icon: 'bi-credit-card', route: '/transactions', when: 'notAdmin' },
    { label: 'Business Cards', icon: 'bi-card-heading', route: '/business-cards' },
    { label: 'RHP Vault', icon: 'bi-archive', route: '/document-hub' },
  ]},
  { id: 'account', label: 'Account', items: [
    { label: 'My Profile', icon: 'bi-person', route: '/profile' },
    { label: 'Translation', icon: 'bi-translate', route: '/translation' },
    { label: 'Announcements', icon: 'bi-broadcast-pin', route: '/broadcasts', badge: 'broadcasts' },
    { label: 'Support', icon: 'bi-life-preserver', route: '/support' },
  ]},
];

export const ADMIN_NAV: NavGroup[] = [
  { id: 'a-people', label: 'People', items: [
    { label: 'User Management', icon: 'bi-people-fill', route: '/admin/users' },
    { label: 'Full Hierarchy', icon: 'bi-diagram-3-fill', route: '/admin/hierarchy' },
    { label: 'APA Applications', icon: 'bi-file-earmark-check', route: '/admin/apa-applications' },
    { label: 'Onboarding Management', icon: 'bi-journal-check', route: '/admin/onboarding' },
    { label: 'Onboarding Doc Types', icon: 'bi-folder-check', route: '/admin/onboarding-doc-types' },
  ]},
  { id: 'a-learning', label: 'Learning', items: [
    { label: 'Licensing', icon: 'bi-award', route: '/admin/licensing' },
    { label: 'ExamFX Management', icon: 'bi-mortarboard-fill', route: '/admin/examfx' },
    { label: 'Training Management', icon: 'bi-collection-play', route: '/admin/training' },
  ]},
  { id: 'a-carriers', label: 'Carriers', items: [
    { label: 'Carrier Management', icon: 'bi-building-fill', route: '/admin/carriers' },
    { label: 'Carrier Appointments', icon: 'bi-award-fill', route: '/admin/carrier-appointments' },
    { label: 'ACA Management', icon: 'bi-heart-pulse', route: '/admin/aca-management' },
  ]},
  { id: 'a-finance', label: 'Finance', items: [
    { label: 'Billing & Payments', icon: 'bi-cash-stack', route: '/admin/payments' },
    { label: 'Commission Statements', icon: 'bi-receipt', route: '/admin/commission-statements' },
    { label: 'Income Paid Approvals', icon: 'bi-check2-square', route: '/admin/income-paid-approvals' },
    { label: 'Product Management', icon: 'bi-box-seam-fill', route: '/admin/products' },
    { label: 'Coupon Management', icon: 'bi-ticket-perforated-fill', route: '/admin/coupons' },
  ]},
  { id: 'a-store', label: 'Store', items: [
    { label: 'Printful Config', icon: 'bi-card-heading', route: '/admin/vistaprint-config' },
    { label: 'Store Orders', icon: 'bi-bag-check', route: '/admin/printful-orders' },
  ]},
  { id: 'a-platform', label: 'Platform', items: [
    { label: 'Promotion Management', icon: 'bi-bar-chart-steps', route: '/admin/promotion-levels' },
    { label: 'Broadcast Management', icon: 'bi-broadcast-pin', route: '/admin/broadcasts' },
    { label: 'Branding', icon: 'bi-palette', route: '/admin/branding' },
    { label: 'Welcome Message', icon: 'bi-chat-heart', route: '/admin/welcome-message' },
    { label: 'System Configuration', icon: 'bi-gear-fill', route: '/admin/config' },
    { label: 'System Monitoring', icon: 'bi-activity', route: '/admin/monitoring' },
    { label: 'iPipeline Administration', icon: 'bi-shield-lock', route: '/ipipeline-admin', when: 'ipipeline' },
  ]},
];
