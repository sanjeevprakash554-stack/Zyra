/**
 * Zyra HRMS — Sub-Phase 10.4 Browser E2E & Responsive Test Suite
 *
 * Covers:
 * - Admin/MD Portal full navigation & key workflows (Employees, Depts, Desigs, Users, Reports,
 *   Announcements, Audit Logs, System Settings)
 * - HR Portal login, modules, and Admin-only restriction check
 * - User Portal login, self-service modules, and Admin/HR restriction check
 * - Responsive viewports: 1920x1080, 1366x768, 768x1024, 390x844 (overflow checks)
 *
 * Execution requires Playwright + running Zyra frontend (and API + test DB in API mode).
 * Use controlled test accounts only (never production credentials).
 */

import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@zyra.demo';
const ADMIN_PASS = process.env.E2E_ADMIN_PASS || 'admin123';
const HR_EMAIL = process.env.E2E_HR_EMAIL || 'hr@zyra.demo';
const HR_PASS = process.env.E2E_HR_PASS || 'hr123';
const USER_EMAIL = process.env.E2E_USER_EMAIL || 'teenu@zyra.demo';
const USER_PASS = process.env.E2E_USER_PASS || 'user123';

const VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
];

async function login(page, email, password) {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/app\//);
}

test('Admin/MD Portal full journey', async ({ page }) => {
  await login(page, ADMIN_EMAIL, ADMIN_PASS);

  for (const route of [
    '/app/admin/overview',
    '/app/admin/employees',
    '/app/admin/departments',
    '/app/admin/designations',
    '/app/admin/users',
    '/app/admin/reports',
    '/app/admin/announcements',
    '/app/audit',
    '/app/admin/settings',
  ]) {
    await page.goto(route);
    await expect(page.locator('h1, h2').first()).toBeVisible();
  }

  // Audit Logs two-tab check
  await page.goto('/app/audit');
  await expect(page.getByRole('tab', { name: /System audit trail/i })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Attendance view log/i })).toBeVisible();

  // System Settings locked audit check
  await page.goto('/app/admin/settings');
  await page.getByRole('tab', { name: /Security & environment/i }).click();
  await expect(page.getByText(/Locked ON/i)).toBeVisible();
});

test('HR Portal login and Admin route restriction', async ({ page }) => {
  await login(page, HR_EMAIL, HR_PASS);
  await page.goto('/app/employees');
  await expect(page.locator('h1, h2').first()).toBeVisible();
  // Admin-only route redirects away
  await page.goto('/app/admin/settings');
  await expect(page).not.toHaveURL(/\/app\/admin\/settings$/);
});

test('User Portal login and Admin/HR route restriction', async ({ page }) => {
  await login(page, USER_EMAIL, USER_PASS);
  await page.goto('/app/payslips');
  await expect(page.locator('h1, h2').first()).toBeVisible();
  await page.goto('/app/admin/overview');
  await expect(page).not.toHaveURL(/\/app\/admin\/overview$/);
  await page.goto('/app/payroll');
  await expect(page).not.toHaveURL(/\/app\/payroll$/);
});

for (const vp of VIEWPORTS) {
  test(`Responsive layout check (${vp.name}: ${vp.width}x${vp.height})`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await login(page, ADMIN_EMAIL, ADMIN_PASS);
    for (const route of ['/app/admin/overview', '/app/admin/announcements', '/app/audit', '/app/admin/settings']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 4);
      expect(overflow, `Horizontal overflow at ${vp.name} on ${route}`).toBe(false);
    }
  });
}
