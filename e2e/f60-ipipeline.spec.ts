import { test, expect, Page } from '@playwright/test';
import { API, as, failOnErrors } from './helpers/api';

const { USERS } = require('./helpers/users');

// Exact URLs supplied by the business (including GAID casing).
const TOOLS = [
  ['life-quotes', 'Life Insurance Quotes', 'https://quote.ipipeline.com/?gaid=3763'],
  ['xrae', 'Underwriting Pre-Screening (XRAE)', 'https://xrae-pd0.ipipeline.com/?gaid=3763'],
  ['carrier-forms', 'Carrier Forms', 'https://formspipe.ipipeline.com/?GAID=3763'],
  ['product-info', 'Product Information & Guidelines', 'https://prodinfo.ipipeline.com/productlist?GAID=3763'],
  ['igo', 'iGO Applications', 'https://pipepasstoigo.ipipeline.com/default.aspx?gaid=3763']
];
const ADMIN_URL = 'http://iservice2.ipipeline.com/';

async function login(page: Page, key: 'admin' | 'agent') {
  await page.goto('/login');
  await page.getByLabel('Email Address').fill(USERS[key].email);
  await page.getByLabel('Password', { exact: true }).fill(USERS[key].password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  // Other specs leave broadcast popups behind; dismiss them so they can't cover the sidebar.
  const dismiss = page.getByRole('button', { name: /Dismiss/ });
  while (await dismiss.first().isVisible({ timeout: 1500 }).catch(() => false)) {
    await dismiss.first().click();
  }
}

// Never hit the real iPipeline hosts from tests.
async function stubIpipeline(page: Page) {
  await page.context().route(/ipipeline\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html>stub</html>' }));
}

test.describe('F60 iPipeline', () => {
  test('F60-API1 tools endpoint requires login and returns the five exact URLs', async ({ request }) => {
    expect((await request.get(`${API}/ipipeline/tools`)).status()).toBe(401);
    const res = await request.get(`${API}/ipipeline/tools`, await as(request, 'agent'));
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((t: any) => t.url)).toEqual(TOOLS.map((t) => t[2]));
  });

  test('F60-API2 admin endpoint: anonymous 401, agent 403 (no URL leaked), admin 200', async ({ request }) => {
    expect((await request.get(`${API}/ipipeline/admin`)).status()).toBe(401);

    const agent = await request.get(`${API}/ipipeline/admin`, await as(request, 'agent'));
    expect(agent.status()).toBe(403);
    expect(JSON.stringify(await agent.json())).not.toContain('iservice2');

    const admin = await request.get(`${API}/ipipeline/admin`, await as(request, 'admin'));
    expect(admin.status()).toBe(200);
    expect((await admin.json()).data.url).toBe(ADMIN_URL);
  });

  test('F60-API3 admin-access hint: agent false, admin true', async ({ request }) => {
    const a = await request.get(`${API}/ipipeline/admin-access`, await as(request, 'agent'));
    const b = await request.get(`${API}/ipipeline/admin-access`, await as(request, 'admin'));
    expect((await a.json()).allowed).toBe(false);
    expect((await b.json()).allowed).toBe(true);
  });

  test('F60-H1 agent sees Quotes & Applications, five tools open exact URLs in new tabs', async ({ page }) => {
    failOnErrors(page);
    await stubIpipeline(page);
    await login(page, 'agent');
    await page.getByRole('link', { name: /Quotes & Applications/ }).click();
    await expect(page).toHaveURL(/\/quotes-applications/);

    for (const [id, name, url] of TOOLS) {
      const card = page.getByTestId(`ipipeline-tool-${id}`);
      await expect(card).toContainText(name);
      await expect(card).not.toHaveAttribute('href', /.*/);
      const popups: unknown[] = [];
      page.on('popup', p => popups.push(p));
      await card.click();
      await expect(page.getByTestId('ipipeline-frame')).toHaveAttribute('src', url);
      expect(popups).toHaveLength(0);
      await page.getByTestId('ipipeline-back').click();
    }
  });

  test('F60-N1 agent has no iPipeline Administration link and is bounced from its URL', async ({ page }) => {
    await login(page, 'agent');
    await expect(page.getByRole('link', { name: /iPipeline Administration/ })).toHaveCount(0);
    await page.goto('/ipipeline-admin');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByTestId('ipipeline-admin-login')).toHaveCount(0);
  });

  test('F60-H2 admin sees Administration, opens exact admin URL in a new tab', async ({ page }) => {
    failOnErrors(page);
    await stubIpipeline(page);
    await login(page, 'admin');
    await expect(page.getByRole('link', { name: /Quotes & Applications/ })).toBeVisible();
    await page.getByRole('link', { name: /iPipeline Administration/ }).click();
    await expect(page).toHaveURL(/\/ipipeline-admin/);
    const btn = page.getByTestId('ipipeline-admin-login');
    await expect(btn).toHaveAttribute('target', '_blank');
    await expect(btn).toHaveAttribute('href', ADMIN_URL);
    const [popup] = await Promise.all([page.waitForEvent('popup'), btn.click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toBe(ADMIN_URL);
  });
});
