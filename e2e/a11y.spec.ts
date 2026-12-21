import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import * as fs from 'fs';
import { API } from './helpers/api';

// Accessibility audit: every routable page, desktop + mobile width, light + dark theme.
// Not a pass/fail gate by default (it reports); set A11Y_STRICT=1 to fail on serious/critical issues.
// Output: e2e/test-results/a11y-report.json  (run:  npx playwright test -c e2e/playwright.config.ts e2e/a11y.spec.ts)
const { USERS } = require('./helpers/users');

const PUBLIC = ['login', 'apply', 'forgot-password', 'apa-payment'];
const AUTH = ['dashboard', 'profile', 'translation', 'notifications', 'broadcasts', 'recruits', 'downline', 'my-team', 'training', 'licensing',
  'production', 'production/income-paid', 'production/ranking', 'carriers', 'commissions', 'document-hub', 'business-cards', 'examfx-progress',
  'quotes-applications', 'support', 'onboarding', 'onboarding-hub', 'onboarding-upload', 'onboarding/edit', 'transactions', 'one-time-payment', 'subscription-payment'];
const ADMIN = ['admin/users', 'admin/hierarchy', 'admin/training', 'admin/coupons', 'admin/config', 'admin/welcome-message', 'admin/carriers', 'admin/products',
  'admin/branding', 'admin/payments', 'admin/apa-applications', 'admin/carrier-appointments', 'admin/commission-statements', 'admin/onboarding-doc-types',
  'admin/onboarding', 'admin/aca-management', 'admin/vistaprint-config', 'admin/printful-orders', 'admin/promotion-levels', 'admin/broadcasts',
  'admin/monitoring', 'admin/income-paid-approvals', 'admin/licensing', 'admin/examfx'];

const VIEWPORTS = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }];
const THEMES = ['light', 'dark'] as const;
const results: any[] = [];

async function session(request: any, who: 'admin' | 'agent') {
  const res = await request.post(`${API}/auth/login`, { data: { email: USERS[who].email, password: USERS[who].password } });
  return res.json();
}

for (const theme of THEMES) for (const vp of VIEWPORTS) {
  test(`axe ${theme} ${vp.name}`, async ({ browser, request }) => {
    test.setTimeout(20 * 60_000);
    const sets: Array<[string, string[]]> = [['public', PUBLIC], ['agent', AUTH], ['admin', ADMIN]];
    for (const [who, routes] of sets) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await ctx.addInitScript((t) => localStorage.setItem('rhp.theme', t), theme);
      if (who !== 'public') {
        const s = await session(request, who === 'admin' ? 'admin' : 'agent');
        await ctx.addInitScript(([tok, user]) => { localStorage.setItem('token', tok as string); localStorage.setItem('user', user as string); }, [s.token, JSON.stringify(s.user)]);
      }
      const page = await ctx.newPage();
      for (const r of routes) {
        try {
          await page.goto('/' + r, { waitUntil: 'networkidle', timeout: 20_000 });
          await page.waitForTimeout(500);
          const ax = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          results.push({ route: r, theme, viewport: vp.name, finalUrl: page.url().replace(/^https?:\/\/[^/]+/, ''), violations: ax.violations.map(v => ({
            id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map(n => ({ target: n.target.join(' '), summary: (n.failureSummary || '').split('\n').slice(1, 3).join(' ') })) })) });
        } catch (e: any) { results.push({ route: r, theme, viewport: vp.name, error: String(e.message).split('\n')[0] }); }
      }
      await ctx.close();
    }
    fs.mkdirSync('e2e/test-results', { recursive: true });
    fs.writeFileSync('e2e/test-results/a11y-report.json', JSON.stringify(results, null, 1));
    if (process.env.A11Y_STRICT) {
      const bad = results.filter(r => r.violations?.some((v: any) => v.impact === 'serious' || v.impact === 'critical'));
      if (bad.length) throw new Error(`${bad.length} page runs with serious/critical a11y issues`);
    }
  });
}
