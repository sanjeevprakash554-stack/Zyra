/**
 * Zyra HRMS — Phase 8 Automated Test Suite: Audit Logs & Announcements Integration
 *
 * NOTE: Backend HTTP/RBAC/audit tests run against an in-memory mock-Prisma layer
 * (NOT a live PostgreSQL instance). Run live DB migration and integration checks
 * separately whenever PostgreSQL is available.
 *
 * Usage (from server/):
 *   node --test tests/audit.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-8-test-jwt-secret-key-minimum-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const {
  classifyAuditSeverity,
  sanitizeAuditValue,
  buildAuditData,
} = require('../src/utils/audit');
const { ALL_PERMISSION_KEYS } = require('../src/middleware/permission.middleware');
const { escapeCsvCell } = require('../src/modules/admin/admin.service');

const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.join(ROOT, 'server', 'prisma', 'schema.prisma');
const MIGRATION_PATH = path.join(
  ROOT,
  'server',
  'prisma',
  'migrations',
  '20261231140000_phase8_audit_severity',
  'migration.sql'
);
const VIEW_LOG_PAGE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'pages', 'ViewLogPage.jsx');
const ANNOUNCEMENTS_PAGE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'pages', 'AnnouncementsPage.jsx');
const ANNOUNCEMENT_MODAL_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'components', 'AnnouncementModal.jsx');
const ADMIN_STORE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'services', 'adminStore.jsx');
const ADMIN_API_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'services', 'adminApi.js');
const ADMIN_SEED_PATH = path.join(ROOT, 'client', 'src', 'seed', 'admin.seed.js');

function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
}

function matchesAuditWhere(row, where = {}) {
  if (!where || typeof where !== 'object') return true;
  if (where.AND && Array.isArray(where.AND)) {
    if (!where.AND.every((sub) => matchesAuditWhere(row, sub))) return false;
  }
  if (where.OR && Array.isArray(where.OR)) {
    if (!where.OR.some((sub) => matchesAuditWhere(row, sub))) return false;
  }
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'AND' || key === 'OR') continue;
    const val = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if (cond.contains !== undefined) {
        const hay = String(val ?? '');
        const needle = String(cond.contains);
        const ok =
          cond.mode === 'insensitive'
            ? hay.toLowerCase().includes(needle.toLowerCase())
            : hay.includes(needle);
        if (!ok) return false;
      }
      if (cond.gte !== undefined && new Date(val).getTime() < new Date(cond.gte).getTime()) {
        return false;
      }
      if (cond.lte !== undefined && new Date(val).getTime() > new Date(cond.lte).getTime()) {
        return false;
      }
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function createMockContext() {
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
        fullName: 'Victor ViewOnly',
        email: 'auditview@zyra.test',
        role: 'hr',
        employmentStatus: 'active',
        customRoleId: 2,
      },
    ],
    [
      3,
      {
        id: 3,
        fullName: 'Nora NoAudit',
        email: 'noaudit@zyra.test',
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
        code: 'AUDIT_VIEWER',
        name: 'Audit Viewer',
        systemRole: 'hr',
        isSystem: false,
        status: 'Active',
        permissions: [
          { permission: { key: 'Audit Logs:View', module: 'Audit Logs', action: 'View' } },
        ],
      },
    ],
    [
      3,
      {
        id: 3,
        code: 'NO_AUDIT',
        name: 'No Audit Role',
        systemRole: 'hr',
        isSystem: false,
        status: 'Active',
        permissions: [
          { permission: { key: 'Dashboard:View', module: 'Dashboard', action: 'View' } },
        ],
      },
    ],
  ]);

  const sessions = new Map([
    ['sid-1', { sessionId: 'sid-1', userId: 1, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
    ['sid-2', { sessionId: 'sid-2', userId: 2, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
    ['sid-3', { sessionId: 'sid-3', userId: 3, revokedAt: null, expiresAt: new Date(Date.now() + 3600000) }],
  ]);

  const auditLogs = [];
  let nextAuditId = 1;
  const announcements = [];
  let nextAnnId = 1;
  const viewLogs = [
    {
      id: 1,
      viewerId: 1,
      viewerRole: 'admin',
      targetUserId: 2,
      viewedAt: new Date('2026-12-30T09:00:00.000Z'),
      viewer: { fullName: 'Ada Admin' },
      targetUser: { fullName: 'Victor ViewOnly' },
    },
  ];

  const signToken = (userId, sid) => {
    const user = users.get(userId);
    return jwt.sign({ id: user.id, role: user.role, email: user.email, sid }, ENV.JWT_SECRET, {
      expiresIn: '1h',
    });
  };

  return {
    users,
    roleDefs,
    sessions,
    auditLogs,
    announcements,
    viewLogs,
    signToken,
    seedAudit(entry) {
      const row = {
        id: nextAuditId++,
        actorId: 1,
        actorName: 'Ada Admin',
        actorEmail: 'admin@zyra.test',
        actorRole: 'admin',
        module: 'General',
        action: 'Updated',
        target: 'Target',
        entityType: null,
        recordId: null,
        description: '',
        status: 'success',
        severity: 'Information',
        beforeState: null,
        afterState: null,
        ipAddress: '127.0.0.1',
        userAgent: 'TestAgent/1.0',
        metadata: null,
        createdAt: new Date('2026-12-28T10:00:00.000Z'),
        ...entry,
      };
      auditLogs.push(row);
      return row;
    },
    install(targetPrisma) {
      const originals = {
        userFindUnique: targetPrisma.user.findUnique,
        roleDefFindUnique: targetPrisma.roleDefinition.findUnique,
        userSessionFindUnique: targetPrisma.userSession.findUnique,
        auditCreate: targetPrisma.auditLog.create,
        auditCount: targetPrisma.auditLog.count,
        auditFindMany: targetPrisma.auditLog.findMany,
        auditFindUnique: targetPrisma.auditLog.findUnique,
        viewLogFindMany: targetPrisma.attendanceViewLog.findMany,
        annCreate: targetPrisma.announcement.create,
        annFindUnique: targetPrisma.announcement.findUnique,
        annUpdate: targetPrisma.announcement.update,
        annDelete: targetPrisma.announcement.delete,
        deptFindFirst: targetPrisma.department.findFirst,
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
        const user = users.get(s.userId) || null;
        return { ...s, user };
      };
      targetPrisma.department.findFirst = async () => null;

      targetPrisma.auditLog.create = async ({ data }) => {
        const row = {
          id: nextAuditId++,
          createdAt: new Date(),
          beforeState: null,
          afterState: null,
          metadata: null,
          ...data,
        };
        auditLogs.push(row);
        return row;
      };
      targetPrisma.auditLog.count = async ({ where } = {}) =>
        auditLogs.filter((r) => matchesAuditWhere(r, where)).length;
      targetPrisma.auditLog.findMany = async ({ where, orderBy, skip = 0, take, distinct } = {}) => {
        if (Array.isArray(distinct) && distinct.includes('action')) {
          const uniq = Array.from(new Set(auditLogs.map((r) => r.action))).sort();
          return uniq.map((action) => ({ action }));
        }
        let rows = auditLogs.filter((r) => matchesAuditWhere(r, where));
        if (Array.isArray(orderBy) && orderBy[0]?.createdAt === 'asc') {
          rows = [...rows].sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id
          );
        } else {
          rows = [...rows].sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.id - a.id
          );
        }
        const sliced = rows.slice(skip, take ? skip + take : undefined);
        return sliced;
      };
      targetPrisma.auditLog.findUnique = async ({ where }) =>
        auditLogs.find((r) => r.id === where.id) || null;

      targetPrisma.attendanceViewLog.findMany = async () => [...viewLogs];

      targetPrisma.announcement.create = async ({ data }) => {
        const row = {
          id: nextAnnId++,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: { id: data.createdById, fullName: users.get(data.createdById)?.fullName || 'Admin', email: 'admin@zyra.test' },
          updatedBy: { id: data.updatedById, fullName: users.get(data.updatedById)?.fullName || 'Admin', email: 'admin@zyra.test' },
        };
        announcements.push(row);
        return row;
      };
      targetPrisma.announcement.findUnique = async ({ where }) =>
        announcements.find((r) => r.id === where.id) || null;
      targetPrisma.announcement.update = async ({ where, data }) => {
        const idx = announcements.findIndex((r) => r.id === where.id);
        if (idx === -1) return null;
        announcements[idx] = { ...announcements[idx], ...data, updatedAt: new Date() };
        return announcements[idx];
      };
      targetPrisma.announcement.delete = async ({ where }) => {
        const idx = announcements.findIndex((r) => r.id === where.id);
        if (idx !== -1) announcements.splice(idx, 1);
      };

      return () => {
        targetPrisma.user.findUnique = originals.userFindUnique;
        targetPrisma.roleDefinition.findUnique = originals.roleDefFindUnique;
        targetPrisma.userSession.findUnique = originals.userSessionFindUnique;
        targetPrisma.auditLog.create = originals.auditCreate;
        targetPrisma.auditLog.count = originals.auditCount;
        targetPrisma.auditLog.findMany = originals.auditFindMany;
        targetPrisma.auditLog.findUnique = originals.auditFindUnique;
        targetPrisma.attendanceViewLog.findMany = originals.viewLogFindMany;
        targetPrisma.announcement.create = originals.annCreate;
        targetPrisma.announcement.findUnique = originals.annFindUnique;
        targetPrisma.announcement.update = originals.annUpdate;
        targetPrisma.announcement.delete = originals.annDelete;
        targetPrisma.department.findFirst = originals.deptFindFirst;
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Test 1: Schema & additive migration integrity
// ---------------------------------------------------------------------------
test('Phase 8 schema & additive severity migration are valid and non-destructive', () => {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  assert.match(schema, /severity\s+String\s+@default\("Information"\)/);
  assert.match(schema, /@@index\(\[severity,\s*createdAt\]\)/);
  assert.match(schema, /@@index\(\[createdAt\]\)/);

  const sql = stripSqlComments(fs.readFileSync(MIGRATION_PATH, 'utf8'));
  assert.match(sql, /ALTER TABLE "AuditLog"/i);
  assert.match(sql, /ADD COLUMN "severity" TEXT NOT NULL DEFAULT 'Information'/i);
  assert.match(sql, /CREATE INDEX "AuditLog_severity_createdAt_idx"/i);
  assert.doesNotMatch(sql, /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM)\b/i);
});

// ---------------------------------------------------------------------------
// Test 2: Audit utility severity classification, sanitization & actor rules
// ---------------------------------------------------------------------------
test('Audit utility classifies severity, redacts secrets, and derives actor from req.user', () => {
  assert.equal(classifyAuditSeverity({ module: 'Security', action: 'Permissions Updated' }), 'Critical');
  assert.equal(classifyAuditSeverity({ module: 'Employees', action: 'Deleted' }), 'Critical');
  assert.equal(classifyAuditSeverity({ module: 'Settings', action: 'Reset' }), 'Critical');
  assert.equal(classifyAuditSeverity({ module: 'Settings', action: 'Updated' }), 'Warning');
  assert.equal(classifyAuditSeverity({ module: 'Announcements', action: 'Archived' }), 'Warning');
  assert.equal(classifyAuditSeverity({ module: 'Departments', action: 'Status: Inactive' }), 'Warning');
  assert.equal(classifyAuditSeverity({ module: 'Announcements', action: 'Created' }), 'Information');

  const cyclic = { ok: 'yes' };
  cyclic.self = cyclic;
  const sanitized = sanitizeAuditValue({
    password: 'secret',
    passwordHash: '$2b$10$abc',
    accessToken: 'tok-1',
    refreshToken: 'tok-2',
    invitationToken: 'inv-1',
    resetToken: 'rst-1',
    apiKey: 'key-1',
    privateKey: 'priv-1',
    documentContent: 'sensitive doc',
    bankAccount: '123456',
    cardNumber: '4111',
    cvv: '999',
    nested: { safe: 'kept', jwt: 'hidden' },
    cyclic,
  });

  for (const key of [
    'password',
    'passwordHash',
    'accessToken',
    'refreshToken',
    'invitationToken',
    'resetToken',
    'apiKey',
    'privateKey',
    'documentContent',
    'bankAccount',
    'cardNumber',
    'cvv',
  ]) {
    assert.equal(sanitized[key], '[REDACTED]', `${key} must be redacted`);
  }
  assert.equal(sanitized.nested.safe, 'kept');
  assert.equal(sanitized.nested.jwt, '[REDACTED]');
  assert.equal(sanitized.cyclic.self, '[Circular]');

  const built = buildAuditData({
    req: {
      user: { id: 1, fullName: 'Ada Admin', email: 'admin@zyra.test', role: 'admin' },
      body: { actorId: 999, actorRole: 'hacker' },
      headers: { 'user-agent': 'UnitTest/1.0' },
      ip: '10.0.0.1',
    },
    module: 'Announcements',
    action: 'Created',
    target: 'Notice',
  });
  assert.equal(built.actorId, 1);
  assert.equal(built.actorRole, 'admin');
  assert.equal(built.severity, 'Information');
  assert.equal(built.status, 'success');

  // Formula-injection CSV escaping check
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('+cmd'), `"'+cmd"`);
  assert.equal(escapeCsvCell('-1+1'), `"'-1+1"`);
  assert.equal(escapeCsvCell('@evil'), `"'@evil"`);
  assert.equal(escapeCsvCell('safe "value"'), `"safe ""value"""`);
});

// ---------------------------------------------------------------------------
// Test 3: Real Express HTTP Audit Logs, RBAC, Immutability, Export & View Logs
// ---------------------------------------------------------------------------
test('Phase 8 Audit Logs HTTP API enforces RBAC, filtering, pagination, CSV safety, immutability, and preserves view logs', async () => {
  const ctx = createMockContext();
  const restore = ctx.install(prisma);

  ctx.seedAudit({
    actorId: 1,
    actorName: 'Ada Admin',
    actorEmail: 'admin@zyra.test',
    actorRole: 'admin',
    module: 'Settings',
    action: 'Updated',
    target: '=SUM(1,2) Org Settings',
    description: 'Updated shift policy',
    severity: 'Warning',
    status: 'success',
    createdAt: new Date('2026-12-20T08:00:00.000Z'),
  });
  ctx.seedAudit({
    actorId: 2,
    actorName: 'Victor ViewOnly',
    actorEmail: 'auditview@zyra.test',
    actorRole: 'hr',
    module: 'Security',
    action: 'Permissions Updated',
    target: 'Finance Manager',
    description: 'Adjusted role permissions',
    severity: 'Critical',
    status: 'success',
    createdAt: new Date('2026-12-25T12:00:00.000Z'),
  });
  ctx.seedAudit({
    actorId: 1,
    actorName: 'Ada Admin',
    actorEmail: 'admin@zyra.test',
    actorRole: 'admin',
    module: 'Leave',
    action: 'Approved',
    target: 'Arun K',
    description: 'Approved leave',
    severity: 'Information',
    status: 'success',
    createdAt: new Date('2026-12-29T15:00:00.000Z'),
  });

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/admin`;

  const adminToken = ctx.signToken(1, 'sid-1');
  const viewOnlyToken = ctx.signToken(2, 'sid-2');
  const noAuditToken = ctx.signToken(3, 'sid-3');

  const call = (urlPath, { method = 'GET', token, body } = {}) =>
    fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  try {
    // 1. Unauthenticated requests denied
    for (const p of ['/audit-logs', '/audit-logs/1', '/audit-logs/export', '/view-logs']) {
      assert.equal((await call(p)).status, 401, `${p} must require auth`);
    }

    // 2. Unauthorized user denied
    assert.equal((await call('/audit-logs', { token: noAuditToken })).status, 403);
    assert.equal((await call('/audit-logs/export', { token: noAuditToken })).status, 403);

    // 3. View-only role can read logs (export=false) but CANNOT export
    const viewRes = await call('/audit-logs', { token: viewOnlyToken });
    assert.equal(viewRes.status, 200);
    const viewData = await viewRes.json();
    assert.deepEqual(viewData.permissions, { view: true, export: false });
    assert.equal((await call('/audit-logs/export', { token: viewOnlyToken })).status, 403);

    // 4. Immutability: no PUT/PATCH/DELETE endpoints exposed
    assert.equal((await call('/audit-logs/1', { method: 'PATCH', token: adminToken, body: { action: 'Tamper' } })).status, 404);
    assert.equal((await call('/audit-logs/1', { method: 'PUT', token: adminToken, body: { action: 'Tamper' } })).status, 404);
    assert.equal((await call('/audit-logs/1', { method: 'DELETE', token: adminToken })).status, 404);

    // 5. Filtering: module, action, actor, severity, date range, combined
    const sevData = await (await call('/audit-logs?severity=Critical', { token: adminToken })).json();
    assert.equal(sevData.logs.length, 1);
    assert.equal(sevData.logs[0].severity, 'Critical');

    const actorData = await (await call('/audit-logs?actor=Victor', { token: adminToken })).json();
    assert.equal(actorData.logs.length, 1);
    assert.equal(actorData.logs[0].actorName, 'Victor ViewOnly');

    const combined = await (
      await call('/audit-logs?module=Settings&severity=Warning&from=2026-12-19&to=2026-12-21', {
        token: adminToken,
      })
    ).json();
    assert.equal(combined.logs.length, 1);
    assert.equal(combined.logs[0].module, 'Settings');
    assert.ok(combined.availableActions.includes('Permissions Updated'));

    // 6. Date validation: invalid calendar date & reversed range
    assert.equal((await call('/audit-logs?from=2026-02-31', { token: adminToken })).status, 400);
    assert.equal((await call('/audit-logs?from=2026-12-30&to=2026-12-20', { token: adminToken })).status, 400);
    assert.equal((await call('/audit-logs?severity=Extreme', { token: adminToken })).status, 400);

    // 7. Pagination with no duplicates & cap at 100
    const page1 = await (await call('/audit-logs?page=1&limit=2', { token: adminToken })).json();
    const page2 = await (await call('/audit-logs?page=2&limit=2', { token: adminToken })).json();
    assert.equal(page1.logs.length, 2);
    assert.equal(page2.logs.length, 1);
    assert.ok(!page2.logs.some((r) => page1.logs.some((p) => p.id === r.id)));
    const capped = await (await call('/audit-logs?limit=500', { token: adminToken })).json();
    assert.equal(capped.pagination.pageSize, 100);

    // 8. CSV Export respects filters & neutralizes formula injection
    const csvRes = await call('/audit-logs/export?module=Settings', { token: adminToken });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type') || '', /text\/csv/i);
    assert.match(csvRes.headers.get('content-disposition') || '', /attachment/i);
    assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
    const csvText = await csvRes.text();
    assert.match(csvText, /"'=SUM\(1,2\) Org Settings"/);
    assert.doesNotMatch(csvText, /Finance Manager/);

    // 9. Successful mutation logs audit event with server-derived actor; failed mutation does NOT
    const countBefore = ctx.auditLogs.length;
    const badAnn = await call('/announcements', {
      method: 'POST',
      token: adminToken,
      body: { title: 'x', content: 'short' },
    });
    assert.equal(badAnn.status, 400);
    assert.equal(ctx.auditLogs.length, countBefore, 'Failed mutation must not log success event');

    const goodAnn = await call('/announcements', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Phase 8 Test Notice',
        content: 'Testing audit event creation with spoofed actor fields.',
        category: 'General',
        audience: 'All',
        status: 'Draft',
        actorId: 999,
        severity: 'Critical',
        createdAt: '1999-01-01T00:00:00.000Z',
      },
    });
    assert.equal(goodAnn.status, 201);
    assert.equal(ctx.auditLogs.length, countBefore + 1);
    const createdAudit = ctx.auditLogs[ctx.auditLogs.length - 1];
    assert.equal(createdAudit.actorId, 1);
    assert.equal(createdAudit.actorRole, 'admin');
    assert.equal(createdAudit.module, 'Announcements');
    assert.equal(createdAudit.action, 'Created');
    assert.equal(createdAudit.severity, 'Information');
    assert.ok(new Date(createdAudit.createdAt).getFullYear() >= 2026);

    // 10. Attendance view logs endpoint preserved with role & resource metadata
    const viewLogRes = await call('/view-logs', { token: adminToken });
    assert.equal(viewLogRes.status, 200);
    const viewLogData = await viewLogRes.json();
    assert.equal(viewLogData.logs.length, 1);
    assert.equal(viewLogData.logs[0].viewerRole, 'admin');
    assert.equal(viewLogData.logs[0].resource, 'Attendance History');
  } finally {
    server.close();
    restore();
  }
});

// ---------------------------------------------------------------------------
// Test 4: Frontend integration, RBAC export gating, formula safety & tokens
// ---------------------------------------------------------------------------
test('Phase 8 frontend pages enforce CSV formula safety, RBAC, expiry checks, and zero hardcoded hex colors', () => {
  const viewLogSrc = fs.readFileSync(VIEW_LOG_PAGE_PATH, 'utf8');
  assert.match(viewLogSrc, /exportAdminAuditLogsCsv/);
  assert.match(viewLogSrc, /auditLogPermissions\?\.export/);
  assert.match(viewLogSrc, /AUDIT_SEVERITY_OPTIONS/);
  assert.match(viewLogSrc, /auditActor/);
  assert.match(viewLogSrc, /Viewed resource/);
  assert.match(viewLogSrc, /from '\.\.\/\.\.\/\.\.\/utils\/spreadsheet'/);
  const spreadsheetSrc = fs.readFileSync(path.join(ROOT, 'client', 'src', 'utils', 'spreadsheet.js'), 'utf8');
  assert.match(spreadsheetSrc, /\^\[=\+\\-@\t\r\]|\^\[=\+\\-@\\t\\r\]/);
  assert.doesNotMatch(viewLogSrc, /#[0-9a-fA-F]{6}\b/);

  const annPageSrc = fs.readFileSync(ANNOUNCEMENTS_PAGE_PATH, 'utf8');
  assert.match(annPageSrc, /Expired/);
  assert.match(annPageSrc, /audienceOptions/);
  assert.doesNotMatch(annPageSrc, /#[0-9a-fA-F]{6}\b/);

  const annModalSrc = fs.readFileSync(ANNOUNCEMENT_MODAL_PATH, 'utf8');
  assert.match(annModalSrc, /isPreviewExpired/);
  assert.match(annModalSrc, /audienceOptions/);

  const storeSrc = fs.readFileSync(ADMIN_STORE_PATH, 'utf8');
  assert.match(storeSrc, /INITIAL_DEMO_AUDIT_LOGS/);
  assert.match(storeSrc, /auditLogPermissions/);
  assert.match(storeSrc, /auditAvailableActions/);
  assert.match(storeSrc, /if \(a\.status !== 'Published'\) return false;/);

  const apiSrc = fs.readFileSync(ADMIN_API_PATH, 'utf8');
  assert.match(apiSrc, /\/api\/admin\/audit-logs\/export/);

  const seedSrc = fs.readFileSync(ADMIN_SEED_PATH, 'utf8');
  assert.match(seedSrc, /INITIAL_DEMO_AUDIT_LOGS/);
});
