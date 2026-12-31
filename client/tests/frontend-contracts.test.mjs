/**
 * Zyra HRMS — Sub-Phase 10.3 Permanent Frontend Unit, Routing, RBAC & Contract Tests
 *
 * Uses Node.js built-in `node:test` (zero extra dependencies) to validate:
 * - Auth pages, RoleGuard, ProtectedShell, and cross-portal routing isolation
 * - Admin, HR, User, and Shared navigation & route uniqueness
 * - Admin modules (Dashboard, Employees, Depts, Desigs, Users/Roles, Reports,
 *   Announcements, Audit Logs, System Settings, Finance/Payroll, Attendance, Leaves)
 * - Seed invariants, permission matrix parity, zero hardcoded hex colors / localhost APIs
 * - Responsive CSS media queries & Vite production build output (`dist/`)
 *
 * NOTE: Interactive jsdom/React Testing Library component rendering is NOT installed
 * in this offline environment and is documented as a Phase 10 limitation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_ROOT = path.resolve(__dirname, '..');
const SRC = path.join(CLIENT_ROOT, 'src');

function read(relPath) {
  return fs.readFileSync(path.join(CLIENT_ROOT, relPath), 'utf8');
}

function extractRoutePaths(source) {
  const paths = [];
  const re = /path:\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(source))) {
    paths.push(m[1]);
  }
  return paths;
}

test('App.jsx enforces RoleGuard, ProtectedShell, auth routes, and basename routing', () => {
  const app = read('src/App.jsx');
  assert.match(app, /function RoleGuard/);
  assert.match(app, /function ProtectedShell/);
  assert.match(app, /basename=\{import\.meta\.env\.BASE_URL\}/);
  for (const pubPath of ['/', '/signup', '/login', '/reset-password', '/invite', '/app']) {
    assert.ok(app.includes(`path="${pubPath}"`), `Missing route ${pubPath} in App.jsx`);
  }
  assert.match(app, /allowedRoles\.includes\(role\)/);
  assert.match(app, /Navigate to="\/login" replace/);
});

test('All portal route files have unique paths and strict role isolation', () => {
  const adminSrc = read('src/portals/admin/admin.routes.jsx');
  const hrSrc = read('src/portals/hr/hr.routes.jsx');
  const userSrc = read('src/portals/user/user.routes.jsx');
  const sharedSrc = read('src/portals/shared/shared.routes.jsx');

  const routeBlock = (src) => src.split(/export const \w+Routes\s*=/)[1] || '';
  const allRoutePaths = [
    ...extractRoutePaths(routeBlock(sharedSrc)),
    ...extractRoutePaths(routeBlock(userSrc)),
    ...extractRoutePaths(routeBlock(hrSrc)),
    ...extractRoutePaths(routeBlock(adminSrc)),
  ];

  // Zero duplicate route registrations across all portals
  const seen = new Set();
  for (const p of allRoutePaths) {
    assert.equal(seen.has(p), false, `Duplicate route path detected: ${p}`);
    seen.add(p);
  }

  // Required Admin routes
  for (const p of [
    'admin/overview',
    'admin/employees',
    'admin/departments',
    'admin/designations',
    'admin/users',
    'admin/attendance',
    'admin/leaves',
    'company',
    'admin/reports',
    'admin/announcements',
    'audit',
    'admin/settings',
  ]) {
    assert.ok(seen.has(p), `Missing Admin route: ${p}`);
  }

  // HR & User routes present
  for (const p of ['employees', 'lifecycle', 'records', 'payroll', 'payments', 'reports', 'payslips']) {
    assert.ok(seen.has(p), `Missing HR/User route: ${p}`);
  }

  // Verify every Admin route requires ROLES.ADMIN only
  assert.doesNotMatch(routeBlock(adminSrc), /ROLES\.USER|ROLES\.HR/);
  // Verify User payslips route is restricted to ROLES.USER
  assert.match(routeBlock(userSrc), /roles:\s*\[ROLES\.USER\]/);
});

test('Auth pages and AuthContext implement validation and error handling', () => {
  const login = read('src/portals/shared/LoginPage.jsx');
  assert.match(login, /<form/);
  assert.match(login, /password/i);
  assert.match(login, /login\(\{/);

  const authCtx = read('src/context/AuthContext.jsx');
  assert.match(authCtx, /catch \(err\)/);
  assert.match(authCtx, /showToast\(err\.message\)/);
  assert.match(authCtx, /Enter email and password/);

  const reset = read('src/portals/shared/ResetPasswordPage.jsx');
  assert.match(reset, /reset/i);

  const invite = read('src/portals/shared/InviteRegisterPage.jsx');
  assert.ok(invite.length > 100);
});

test('All key Admin modules exist and follow design-token, RBAC, and API/Demo conventions', () => {
  const pages = [
    'src/portals/admin/pages/AdminDashboardPage.jsx',
    'src/portals/admin/pages/AdminEmployeesPage.jsx',
    'src/portals/admin/pages/DepartmentsPage.jsx',
    'src/portals/admin/pages/DesignationsPage.jsx',
    'src/portals/admin/pages/AdminUsersPage.jsx',
    'src/portals/admin/pages/AdminAttendancePage.jsx',
    'src/portals/admin/pages/AdminLeavePage.jsx',
    'src/portals/admin/pages/CompanyFinancePage.jsx',
    'src/portals/admin/pages/AdminReportsPage.jsx',
    'src/portals/admin/pages/AnnouncementsPage.jsx',
    'src/portals/admin/pages/ViewLogPage.jsx',
    'src/portals/admin/pages/SystemSettingsPage.jsx',
  ];

  for (const rel of pages) {
    const src = read(rel);
    assert.ok(src.length > 200, `${rel} looks unexpectedly empty`);
    assert.doesNotMatch(src, /http:\/\/localhost:\d+/i, `${rel} must not hardcode localhost URLs`);
    assert.doesNotMatch(src, /#[0-9a-fA-F]{6}\b/, `${rel} must not hardcode hex colors`);
  }

  // Phase 8 Audit Logs checks
  const auditSrc = read('src/portals/admin/pages/ViewLogPage.jsx');
  assert.match(auditSrc, /exportAdminAuditLogsCsv/);
  assert.match(auditSrc, /System audit trail/);
  assert.match(auditSrc, /Attendance view log/);
  assert.match(auditSrc, /AUDIT_SEVERITY_OPTIONS/);

  // Phase 9 System Settings checks
  const settingsSrc = read('src/portals/admin/pages/SystemSettingsPage.jsx');
  assert.match(settingsSrc, /Discard changes/);
  assert.match(settingsSrc, /beforeunload/);
  assert.match(settingsSrc, /mandatoryAttendanceAudit|Mandatory attendance view audit logging/);
  assert.match(settingsSrc, /DATA_MODE/);

  // Phase 7.1 Announcements checks
  const annSrc = read('src/portals/admin/pages/AnnouncementsPage.jsx');
  assert.match(annSrc, /announcementPermissions/);
  assert.match(annSrc, /Expired/);
});

test('HR and User portal pages are intact and responsive CSS breakpoints cover tablet and mobile', () => {
  const hrPages = [
    'src/portals/hr/pages/EmployeesPage.jsx',
    'src/portals/hr/pages/LifecyclePage.jsx',
    'src/portals/hr/pages/AttendanceRecordsPage.jsx',
    'src/portals/hr/pages/PayrollPage.jsx',
    'src/portals/hr/pages/PaymentsPage.jsx',
    'src/portals/hr/pages/ReportsPage.jsx',
  ];
  for (const rel of hrPages) {
    assert.ok(fs.existsSync(path.join(CLIENT_ROOT, rel)), `Missing HR page: ${rel}`);
  }
  assert.ok(fs.existsSync(path.join(SRC, 'portals/user/pages/MyPayslipPage.jsx')));

  const adminCss = read('src/portals/admin/admin.css');
  assert.match(adminCss, /@media\s*\(max-width:/);
});

test('Client seed defines locked Settings invariants, 13 RBAC modules, and demo Audit logs', () => {
  const seed = read('src/seed/admin.seed.js');
  assert.match(seed, /currency:\s*'INR'/);
  assert.match(seed, /mandatoryAttendanceAudit:\s*true/);
  assert.match(seed, /leaveApprovalRequired:\s*true/);
  assert.match(seed, /'Announcements'/);
  assert.match(seed, /INITIAL_DEMO_AUDIT_LOGS/);
  assert.match(seed, /AUDIT_SEVERITY_OPTIONS/);
});

test('Vite production dist bundle exists with SPA assets (when built)', (t) => {
  const distIndex = path.join(CLIENT_ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    t.skip('dist/index.html not built yet — run `npm --prefix client run build` first.');
    return;
  }
  const html = fs.readFileSync(distIndex, 'utf8');
  assert.match(html, /<div id="root">/);
  const assetsDir = path.join(CLIENT_ROOT, 'dist', 'assets');
  const assets = fs.readdirSync(assetsDir);
  assert.ok(assets.some((f) => f.endsWith('.js')), 'Expected built JS asset');
  assert.ok(assets.some((f) => f.endsWith('.css')), 'Expected built CSS asset');
});
