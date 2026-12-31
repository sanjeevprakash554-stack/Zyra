/**
 * Zyra HRMS — Phase 9 Automated Test Suite: System Settings
 *
 * NOTE: Backend HTTP/RBAC/audit tests run against an in-memory mock-Prisma layer
 * (NOT a live PostgreSQL instance). Run live DB migration and integration checks
 * separately whenever PostgreSQL is available.
 *
 * Usage (from server/):
 *   node --test tests/settings.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-9-test-jwt-secret-key-minimum-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const { ALL_PERMISSION_KEYS } = require('../src/middleware/permission.middleware');

const ROOT = path.resolve(__dirname, '..', '..');
const SETTINGS_PAGE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'pages', 'SystemSettingsPage.jsx');
const ADMIN_SEED_PATH = path.join(ROOT, 'client', 'src', 'seed', 'admin.seed.js');
const ADMIN_ROUTES_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'admin.routes.jsx');

function createMockSettingsContext() {
  const users = new Map([
    [
      1,
      {
        id: 1,
        fullName: 'Ada Admin',
        email: 'admin@zyra.test',
        role: 'admin',
        employmentStatus: 'active',
        customRoleId: 1,
      },
    ],
    [
      2,
      {
        id: 2,
        fullName: 'Vera ViewOnly',
        email: 'settingsview@zyra.test',
        role: 'hr',
        employmentStatus: 'active',
        customRoleId: 2,
      },
    ],
    [
      3,
      {
        id: 3,
        fullName: 'Nora NoSettings',
        email: 'nosettings@zyra.test',
        role: 'hr',
        employmentStatus: 'active',
        customRoleId: 3,
      },
    ],
  ]);

  const roleDefs = new Map([
    [
      1,
      {
        id: 1,
        code: 'SYSTEM_ADMIN',
        name: 'System Admin',
        systemRole: 'admin',
        isSystem: true,
        status: 'Active',
        permissions: ALL_PERMISSION_KEYS.map((key) => {
          const [module, action] = key.split(':');
          return { permission: { key, module, action } };
        }),
      },
    ],
    [
      2,
      {
        id: 2,
        code: 'SETTINGS_VIEWER',
        name: 'Settings Viewer',
        systemRole: 'hr',
        isSystem: false,
        status: 'Active',
        permissions: [{ permission: { key: 'Settings:View', module: 'Settings', action: 'View' } }],
      },
    ],
    [
      3,
      {
        id: 3,
        code: 'NO_SETTINGS',
        name: 'No Settings Role',
        systemRole: 'hr',
        isSystem: false,
        status: 'Active',
        permissions: [{ permission: { key: 'Dashboard:View', module: 'Dashboard', action: 'View' } }],
      },
    ],
  ]);

  const sessions = new Map([
    ['sid-1', { sessionId: 'sid-1', userId: 1, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
    ['sid-2', { sessionId: 'sid-2', userId: 2, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
    ['sid-3', { sessionId: 'sid-3', userId: 3, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
  ]);

  let settingsRow = null;
  const auditLogs = [];
  let nextAuditId = 1;

  const signToken = (userId, sid) => {
    const user = users.get(userId);
    return jwt.sign({ id: user.id, role: user.role, email: user.email, sid }, ENV.JWT_SECRET, {
      expiresIn: '1h',
    });
  };

  return {
    auditLogs,
    signToken,
    install(targetPrisma) {
      const originals = {
        userFindUnique: targetPrisma.user.findUnique,
        roleDefFindUnique: targetPrisma.roleDefinition.findUnique,
        userSessionFindUnique: targetPrisma.userSession.findUnique,
        settingFindUnique: targetPrisma.systemSetting.findUnique,
        settingUpsert: targetPrisma.systemSetting.upsert,
        auditCreate: targetPrisma.auditLog.create,
      };

      targetPrisma.user.findUnique = async ({ where }) => {
        const user = users.get(where.id);
        if (!user) return null;
        return {
          ...user,
          customRole: user.customRoleId ? roleDefs.get(user.customRoleId) || null : null,
        };
      };
      targetPrisma.roleDefinition.findUnique = async ({ where }) => roleDefs.get(where.id) || null;
      targetPrisma.userSession.findUnique = async ({ where }) => {
        const s = sessions.get(where.sessionId);
        if (!s) return null;
        return { ...s, user: users.get(s.userId) || null };
      };
      targetPrisma.systemSetting.findUnique = async ({ where }) => {
        if (where.key !== 'default' || !settingsRow) return null;
        return {
          ...settingsRow,
          updatedBy: settingsRow.updatedById ? users.get(settingsRow.updatedById) || null : null,
        };
      };
      targetPrisma.systemSetting.upsert = async ({ update, create }) => {
        const now = new Date();
        settingsRow = settingsRow
          ? { ...settingsRow, ...update, updatedAt: now }
          : { id: 1, ...create, createdAt: now, updatedAt: now };
        return {
          ...settingsRow,
          updatedBy: settingsRow.updatedById ? users.get(settingsRow.updatedById) || null : null,
        };
      };
      targetPrisma.auditLog.create = async ({ data }) => {
        const row = { id: nextAuditId++, createdAt: new Date(), ...data };
        auditLogs.push(row);
        return row;
      };

      return () => {
        targetPrisma.user.findUnique = originals.userFindUnique;
        targetPrisma.roleDefinition.findUnique = originals.roleDefFindUnique;
        targetPrisma.userSession.findUnique = originals.userSessionFindUnique;
        targetPrisma.systemSetting.findUnique = originals.settingFindUnique;
        targetPrisma.systemSetting.upsert = originals.settingUpsert;
        targetPrisma.auditLog.create = originals.auditCreate;
      };
    },
  };
}

test('Phase 9 System Settings API enforces RBAC, strict validation, locked invariants, audit diffs, and persistence', async () => {
  const ctx = createMockSettingsContext();
  const restore = ctx.install(prisma);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/admin`;

  const adminToken = ctx.signToken(1, 'sid-1');
  const viewOnlyToken = ctx.signToken(2, 'sid-2');
  const noSettingsToken = ctx.signToken(3, 'sid-3');

  const call = (urlPath, { method = 'GET', token, body } = {}) =>
    fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  try {
    // 1. Unauthenticated denied
    assert.equal((await call('/settings')).status, 401);
    assert.equal((await call('/settings', { method: 'PUT', body: { organizationName: 'X' } })).status, 401);
    assert.equal((await call('/settings/reset', { method: 'POST' })).status, 401);

    // 2. Unauthorized denied
    assert.equal((await call('/settings', { token: noSettingsToken })).status, 403);
    assert.equal((await call('/settings', { method: 'PUT', token: viewOnlyToken, body: { organizationName: 'Blocked' } })).status, 403);
    assert.equal((await call('/settings/reset', { method: 'POST', token: viewOnlyToken })).status, 403);

    // 3. Initial retrieval returns safe defaults & permissions without secrets
    const initRes = await call('/settings', { token: viewOnlyToken });
    assert.equal(initRes.status, 200);
    const initData = await initRes.json();
    assert.equal(initData.isDefault, true);
    assert.deepEqual(initData.permissions, { view: true, edit: false });
    assert.equal(initData.settings.currency, 'INR');
    assert.equal(initData.settings.mandatoryAttendanceAudit, true);
    assert.equal('password' in initData.settings, false);
    assert.equal('jwtSecret' in initData.settings, false);
    assert.equal('databaseUrl' in initData.settings, false);

    // 4. Invalid payloads rejected and do NOT write success audit events
    const auditBefore = ctx.auditLogs.length;
    const badPayloads = [
      { label: 'bad email', body: { supportEmail: 'not-an-email' } },
      { label: 'bad timezone', body: { timezone: 'Mars/Olympus' } },
      { label: 'short org name', body: { organizationName: 'A' } },
      { label: 'workingDays out of range', body: { workingDaysPerMonth: 45 } },
      { label: 'workingHours empty string', body: { workingHoursPerDay: '' } },
      { label: 'grace empty string', body: { lateGraceMinutes: '' } },
      { label: 'quota empty string', body: { casualLeaveQuota: '' } },
      { label: 'shift end before start', body: { shiftStart: '18:00', shiftEnd: '09:00' } },
      { label: 'empty weeklyOffDays', body: { weeklyOffDays: [] } },
      { label: 'invalid weeklyOffDays entry', body: { weeklyOffDays: ['Funday'] } },
      { label: 'payCycleDay 0', body: { payCycleDay: 0 } },
      { label: 'payCycleDay 32', body: { payCycleDay: 32 } },
      { label: 'invalid sessionTimeout', body: { sessionTimeoutMinutes: 999 } },
      { label: 'non-boolean toggle', body: { leaveApprovalRequired: 'false' } },
    ];
    for (const tc of badPayloads) {
      const res = await call('/settings', { method: 'PUT', token: adminToken, body: tc.body });
      assert.equal(res.status, 400, `${tc.label} must return 400`);
    }
    assert.equal(ctx.auditLogs.length, auditBefore, 'Failed updates must not log success audit records');

    // 5. Valid update persists, forces locked invariants, and logs audit diff metadata
    const saveRes = await call('/settings', {
      method: 'PUT',
      token: adminToken,
      body: {
        organizationName: 'Zyra Tech Pvt Ltd',
        supportEmail: 'ADMIN@ZYRA.TEST',
        timezone: 'UTC',
        currency: 'USD',
        mandatoryAttendanceAudit: false,
        lateGraceMinutes: 20,
        weeklyOffDays: ['Sat', 'Sun', 'Sun'],
        casualLeaveQuota: 10,
        payCycleDay: 28,
        sessionTimeoutMinutes: 120,
      },
    });
    assert.equal(saveRes.status, 200);
    const savedData = await saveRes.json();
    assert.equal(savedData.settings.organizationName, 'Zyra Tech Pvt Ltd');
    assert.equal(savedData.settings.supportEmail, 'admin@zyra.test');
    assert.equal(savedData.settings.timezone, 'UTC');
    assert.equal(savedData.settings.currency, 'INR', 'Currency must remain locked to INR');
    assert.equal(savedData.settings.mandatoryAttendanceAudit, true, 'Mandatory audit must stay locked ON');
    assert.deepEqual(savedData.settings.weeklyOffDays, ['Sat', 'Sun'], 'Duplicate weekdays must be deduped');
    assert.equal(savedData.settings.updatedByName, 'Ada Admin');

    // Verify audit event captures module, actor, changedFields, changedCategories
    assert.equal(ctx.auditLogs.length, auditBefore + 1);
    const updateAudit = ctx.auditLogs[ctx.auditLogs.length - 1];
    assert.equal(updateAudit.module, 'Settings');
    assert.equal(updateAudit.action, 'Updated');
    assert.equal(updateAudit.actorId, 1);
    assert.equal(updateAudit.actorRole, 'admin');
    assert.equal(updateAudit.severity, 'Warning');
    assert.ok(updateAudit.metadata.changedFields.includes('organizationName'));
    assert.ok(updateAudit.metadata.changedFields.includes('timezone'));
    assert.ok(updateAudit.metadata.changedCategories.includes('Organisation Profile'));
    assert.ok(updateAudit.metadata.changedCategories.includes('Work & Attendance'));

    // 6. Persistence across subsequent GET
    const getAfter = await (await call('/settings', { token: adminToken })).json();
    assert.equal(getAfter.isDefault, false);
    assert.equal(getAfter.settings.organizationName, 'Zyra Tech Pvt Ltd');
    assert.equal(getAfter.settings.payCycleDay, 28);

    // 7. Reset restores defaults and logs Critical Reset audit
    const resetRes = await call('/settings/reset', { method: 'POST', token: adminToken });
    assert.equal(resetRes.status, 200);
    const resetData = await resetRes.json();
    assert.equal(resetData.settings.timezone, 'Asia/Kolkata');
    assert.equal(resetData.settings.mandatoryAttendanceAudit, true);
    assert.equal(resetData.settings.currency, 'INR');
    const resetAudit = ctx.auditLogs[ctx.auditLogs.length - 1];
    assert.equal(resetAudit.module, 'Settings');
    assert.equal(resetAudit.action, 'Reset');
    assert.equal(resetAudit.severity, 'Critical');
  } finally {
    server.close();
    restore();
  }
});

test('Phase 9 SystemSettingsPage frontend satisfies UX, read-only, copy, route, and token checks', () => {
  const src = fs.readFileSync(SETTINGS_PAGE_PATH, 'utf8');
  assert.match(src, /Discard changes/);
  assert.match(src, /beforeunload/);
  assert.match(src, /Last saved:/);
  assert.match(src, /Access restricted/);
  assert.match(src, /disabled=\{!canEdit \|\| saving\}/);
  assert.match(src, /FIELD_TO_TAB/);
  assert.match(src, /persisted in PostgreSQL as administrative preferences/);
  assert.doesNotMatch(src, /save your administrative preference for this session only/i);
  assert.doesNotMatch(src, /#[0-9a-fA-F]{6}\b/);

  const seedSrc = fs.readFileSync(ADMIN_SEED_PATH, 'utf8');
  assert.match(seedSrc, /leaveApprovalRequired:\s*true/);

  const routesSrc = fs.readFileSync(ADMIN_ROUTES_PATH, 'utf8');
  assert.match(routesSrc, /admin\/settings/);
});
