/**
 * Zyra HRMS — Phase 7.1 Focused Test Suite: Persistent Announcements
 *
 * NOTE: Backend HTTP/RBAC/audit/backfill tests run against an in-memory
 * mock-Prisma layer (NOT a live PostgreSQL instance). Run live DB migration
 * and integration checks separately whenever PostgreSQL is available.
 *
 * Usage (from server/):
 *   node --test tests/announcements.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

// Ensure deterministic test env before loading app/env
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-7-1-test-jwt-secret-key-minimum-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const {
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  ALL_PERMISSION_KEYS,
} = require('../src/middleware/permission.middleware');
const {
  DEFAULT_ROLES,
  buildPresetPermissionKeys,
  runPhase6Backfill,
} = require('../prisma/backfillPhase6');

const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.join(ROOT, 'server', 'prisma', 'schema.prisma');
const MIGRATION_PATH = path.join(
  ROOT,
  'server',
  'prisma',
  'migrations',
  '20261231100000_phase7_1_announcements',
  'migration.sql'
);
const CLIENT_SEED_PATH = path.join(ROOT, 'client', 'src', 'seed', 'admin.seed.js');
const ADMIN_STORE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'services', 'adminStore.jsx');
const ANNOUNCEMENTS_PAGE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'pages', 'AnnouncementsPage.jsx');
const ANNOUNCEMENT_MODAL_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'components', 'AnnouncementModal.jsx');
const DASHBOARD_PAGE_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'pages', 'AdminDashboardPage.jsx');
const ADMIN_CSS_PATH = path.join(ROOT, 'client', 'src', 'portals', 'admin', 'admin.css');

// ---------------------------------------------------------------------------
// 1. In-memory mock-Prisma factory for HTTP/RBAC/audit tests
// ---------------------------------------------------------------------------
function createMockState() {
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
        fullName: 'Vera Viewer',
        email: 'viewer@zyra.test',
        role: 'hr',
        employmentStatus: 'active',
        customRoleId: 2,
      },
    ],
    [
      3,
      {
        id: 3,
        fullName: 'Evan Exited',
        email: 'exited@zyra.test',
        role: 'admin',
        employmentStatus: 'exited',
        customRoleId: 1,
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
        code: 'VIEWER_ONLY',
        name: 'Announcements Viewer',
        systemRole: 'hr',
        isSystem: false,
        status: 'Active',
        permissions: [
          {
            permission: {
              key: 'Announcements:View',
              module: 'Announcements',
              action: 'View',
            },
          },
        ],
      },
    ],
  ]);

  const sessions = new Map([
    [
      'sid-admin',
      {
        id: 101,
        sessionId: 'sid-admin',
        userId: 1,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        createdAt: new Date(),
      },
    ],
    [
      'sid-viewer',
      {
        id: 102,
        sessionId: 'sid-viewer',
        userId: 2,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        createdAt: new Date(),
      },
    ],
    [
      'sid-exited',
      {
        id: 103,
        sessionId: 'sid-exited',
        userId: 3,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        createdAt: new Date(),
      },
    ],
  ]);

  return {
    users,
    roleDefs,
    sessions,
    announcements: [],
    nextAnnouncementId: 1,
    auditLogs: [],
    failAuthDb: false,
    failAuditWrite: false,
  };
}

function attachMockPrisma(state) {
  const originals = {
    userSession: prisma.userSession,
    user: prisma.user,
    announcement: prisma.announcement,
    auditLog: prisma.auditLog,
  };

  function hydrateAnnouncement(row, include) {
    if (!row) return null;
    const copy = { ...row };
    if (include?.createdBy) {
      const u = state.users.get(row.createdById);
      copy.createdBy = u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
    }
    if (include?.updatedBy) {
      const u = state.users.get(row.updatedById);
      copy.updatedBy = u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
    }
    return copy;
  }

  function matchWhere(row, where = {}) {
    if (where.id !== undefined && row.id !== where.id) return false;
    if (where.category !== undefined && row.category !== where.category) return false;
    if (where.audience !== undefined && row.audience !== where.audience) return false;
    if (where.priority !== undefined && row.priority !== where.priority) return false;
    if (where.status !== undefined && row.status !== where.status) return false;
    if (where.pinned !== undefined && row.pinned !== where.pinned) return false;
    if (Array.isArray(where.OR) && where.OR.length > 0) {
      const matched = where.OR.some((clause) => {
        const [field, cond] = Object.entries(clause)[0];
        const needle = String(cond?.contains || '').toLowerCase();
        return String(row[field] || '').toLowerCase().includes(needle);
      });
      if (!matched) return false;
    }
    return true;
  }

  prisma.userSession = {
    findUnique: async ({ where }) => {
      const s = state.sessions.get(where.sessionId);
      if (!s) return null;
      const u = state.users.get(s.userId);
      return {
        ...s,
        user: u
          ? {
              id: u.id,
              email: u.email,
              role: u.role,
              fullName: u.fullName,
              employmentStatus: u.employmentStatus,
            }
          : null,
      };
    },
  };

  prisma.user = {
    findUnique: async ({ where }) => {
      if (state.failAuthDb) {
        throw new Error('Simulated DB outage');
      }
      const u = state.users.get(where.id);
      if (!u) return null;
      return {
        ...u,
        customRole: u.customRoleId ? state.roleDefs.get(u.customRoleId) || null : null,
      };
    },
  };

  prisma.announcement = {
    count: async ({ where } = {}) =>
      state.announcements.filter((row) => matchWhere(row, where)).length,
    findMany: async ({ where, include, skip = 0, take = 25 } = {}) => {
      const rows = state.announcements
        .filter((row) => matchWhere(row, where))
        .sort((a, b) => {
          const pinDiff = Number(b.pinned) - Number(a.pinned);
          if (pinDiff !== 0) return pinDiff;
          const dateDiff = new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime();
          if (dateDiff !== 0) return dateDiff;
          return b.id - a.id;
        });
      return rows.slice(skip, skip + take).map((row) => hydrateAnnouncement(row, include));
    },
    findUnique: async ({ where, include }) => {
      const row = state.announcements.find((r) => r.id === where.id);
      return hydrateAnnouncement(row, include);
    },
    create: async ({ data, include }) => {
      const now = new Date();
      const row = {
        id: state.nextAnnouncementId++,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      state.announcements.push(row);
      return hydrateAnnouncement(row, include);
    },
    update: async ({ where, data, include }) => {
      const idx = state.announcements.findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error('Not found');
      const updated = {
        ...state.announcements[idx],
        ...data,
        updatedAt: new Date(),
      };
      state.announcements[idx] = updated;
      return hydrateAnnouncement(updated, include);
    },
    delete: async ({ where }) => {
      const idx = state.announcements.findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error('Not found');
      const [removed] = state.announcements.splice(idx, 1);
      return removed;
    },
  };

  prisma.auditLog = {
    create: async ({ data }) => {
      if (state.failAuditWrite) {
        throw new Error('Simulated audit failure');
      }
      const entry = { id: state.auditLogs.length + 1, ...data, createdAt: new Date() };
      state.auditLogs.push(entry);
      return entry;
    },
  };

  return () => {
    prisma.userSession = originals.userSession;
    prisma.user = originals.user;
    prisma.announcement = originals.announcement;
    prisma.auditLog = originals.auditLog;
  };
}

function signToken(id, sid) {
  return jwt.sign({ id, sid }, ENV.JWT_SECRET, { expiresIn: '1h' });
}

// ---------------------------------------------------------------------------
// 2. Schema & Migration Consistency Tests
// ---------------------------------------------------------------------------
test('Schema & migration: Announcement model, enum, relations, indexes, and additive DDL match', () => {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

  assert.match(schema, /enum AnnouncementStatus\s*\{\s*Draft\s+Published\s+Archived\s*\}/s);
  assert.match(schema, /model Announcement\s*\{/);
  for (const field of [
    'title',
    'content',
    'category',
    'audience',
    'priority',
    'status',
    'pinned',
    'publishDate',
    'expiryDate',
    'createdById',
    'updatedById',
    'createdAt',
    'updatedAt',
  ]) {
    assert.match(schema, new RegExp(`\\b${field}\\b`), `Missing field "${field}" in schema`);
    assert.match(sql, new RegExp(`"${field}"`), `Missing column "${field}" in migration SQL`);
  }

  assert.match(schema, /createdAnnouncements\s+Announcement\[\]\s+@relation\("AnnouncementCreator"\)/);
  assert.match(schema, /updatedAnnouncements\s+Announcement\[\]\s+@relation\("AnnouncementUpdater"\)/);
  assert.match(sql, /CREATE TYPE "AnnouncementStatus" AS ENUM \('Draft', 'Published', 'Archived'\);/);
  assert.match(sql, /CREATE TABLE "Announcement"/);
  assert.match(sql, /ON DELETE SET NULL/);

  for (const idx of [
    'Announcement_status_pinned_publishDate_idx',
    'Announcement_category_status_idx',
    'Announcement_audience_status_idx',
    'Announcement_expiryDate_idx',
  ]) {
    assert.match(sql, new RegExp(`CREATE INDEX "${idx}"`));
  }

  // Strictly additive — no destructive DDL
  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b|\bDROP\s+COLUMN\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
});

// ---------------------------------------------------------------------------
// 3. RBAC Registry Consistency & Backfill Idempotency
// ---------------------------------------------------------------------------
test('RBAC registries: Announcements module synchronized (13 x 7 = 91 canonical keys)', () => {
  assert.ok(PERMISSION_MODULES.includes('Announcements'));
  assert.equal(PERMISSION_MODULES.length, 13);
  assert.equal(PERMISSION_ACTIONS.length, 7);
  assert.equal(ALL_PERMISSION_KEYS.length, 91);

  const clientSeed = fs.readFileSync(CLIENT_SEED_PATH, 'utf8');
  assert.match(clientSeed, /'Announcements'/);
  assert.match(clientSeed, /ANNOUNCEMENT_PRIORITIES/);
});

test('Backfill idempotency: run 1 upgrades existing DB with Announcements perms; run 2 makes zero changes', async () => {
  // Simulate an existing Phase 6 DB that has 12 modules (84 permissions) and 5 built-in roles
  const existingPerms = [];
  const legacyModules = PERMISSION_MODULES.filter((m) => m !== 'Announcements');
  let permId = 1;
  for (const mod of legacyModules) {
    for (const action of PERMISSION_ACTIONS) {
      existingPerms.push({ id: permId++, module: mod, action, key: `${mod}:${action}`, description: '' });
    }
  }
  const roleMap = new Map();
  let roleId = 1;
  const rolePerms = new Set();
  for (const r of DEFAULT_ROLES) {
    const rec = {
      id: roleId++,
      code: r.code,
      name: r.name,
      systemRole: r.systemRole,
      isSystem: r.isSystem,
      status: 'Active',
    };
    roleMap.set(rec.code, rec);
    // Pre-populate legacy (non-Announcements) grants to simulate a Phase 6 DB
    for (const key of buildPresetPermissionKeys(r.preset)) {
      if (key.startsWith('Announcements:')) continue;
      const perm = existingPerms.find((p) => p.key === key);
      if (perm) rolePerms.add(`${rec.id}:${perm.id}`);
    }
  }
  const departments = [];
  const designations = [];
  let deptId = 1;
  let desigId = 1;

  const mockBackfillPrisma = {
    department: {
      findUnique: async ({ where }) =>
        departments.find((d) => d.code === where.code || d.name === where.name) || null,
      findMany: async () => [...departments],
      create: async ({ data }) => {
        const created = { id: deptId++, ...data };
        departments.push(created);
        return created;
      },
    },
    designation: {
      findUnique: async ({ where }) => designations.find((d) => d.code === where.code) || null,
      findFirst: async () => null,
      findMany: async () => [...designations],
      create: async ({ data }) => {
        const created = { id: desigId++, ...data };
        designations.push(created);
        return created;
      },
    },
    permission: {
      findUnique: async ({ where }) => existingPerms.find((p) => p.key === where.key) || null,
      create: async ({ data }) => {
        const created = { id: permId++, ...data };
        existingPerms.push(created);
        return created;
      },
      findMany: async () => [...existingPerms],
    },
    roleDefinition: {
      findUnique: async ({ where }) => roleMap.get(where.code) || null,
      findMany: async () => [...roleMap.values()],
      create: async ({ data }) => {
        const created = { id: roleId++, ...data };
        roleMap.set(data.code, created);
        return created;
      },
    },
    rolePermission: {
      count: async ({ where }) => {
        const prefix = `${where.roleId}:`;
        let count = 0;
        for (const k of rolePerms) {
          if (k.startsWith(prefix)) count++;
        }
        return count;
      },
      createMany: async ({ data }) => {
        let count = 0;
        for (const item of data) {
          const k = `${item.roleId}:${item.permissionId}`;
          if (!rolePerms.has(k)) {
            rolePerms.add(k);
            count++;
          }
        }
        return { count };
      },
    },
    user: {
      findMany: async () => [],
      update: async ({ data }) => data,
    },
    invitation: {
      findMany: async () => [],
      update: async ({ data }) => data,
    },
  };

  const expectedSystemAnnouncementGrants = DEFAULT_ROLES.filter((r) => r.isSystem).reduce(
    (sum, r) =>
      sum + buildPresetPermissionKeys(r.preset).filter((k) => k.startsWith('Announcements:')).length,
    0
  );
  const run1 = await runPhase6Backfill(mockBackfillPrisma);
  assert.equal(run1.permissionsCreated, 7);
  assert.equal(run1.rolesCreated, 0);
  assert.equal(run1.rolePermissionsEnsured, expectedSystemAnnouncementGrants);

  const run2 = await runPhase6Backfill(mockBackfillPrisma);
  assert.equal(run2.permissionsCreated, 0);
  assert.equal(run2.rolePermissionsEnsured, 0);
});

// ---------------------------------------------------------------------------
// 4. Express HTTP API Integration Tests (Mock Prisma)
// ---------------------------------------------------------------------------
test('Announcements API: Auth, RBAC, CRUD, validation, transitions, mass-assignment, pagination, and audit logs', async (t) => {
  const state = createMockState();
  const restore = attachMockPrisma(state);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    restore();
  });

  const adminToken = signToken(1, 'sid-admin');
  const viewerToken = signToken(2, 'sid-viewer');
  const exitedToken = signToken(3, 'sid-exited');

  async function req(method, urlPath, { token, body } = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, body: json };
  }

  // 4a. Unauthenticated access -> 401 on all 8 routes
  for (const [m, p] of [
    ['GET', '/api/admin/announcements'],
    ['GET', '/api/admin/announcements/1'],
    ['POST', '/api/admin/announcements'],
    ['PATCH', '/api/admin/announcements/1'],
    ['PATCH', '/api/admin/announcements/1/pin'],
    ['POST', '/api/admin/announcements/1/publish'],
    ['POST', '/api/admin/announcements/1/archive'],
    ['DELETE', '/api/admin/announcements/1'],
  ]) {
    const r = await req(m, p);
    assert.equal(r.status, 401, `${m} ${p} should return 401 without token`);
  }

  // 4b. Exited user -> 403
  assert.equal((await req('GET', '/api/admin/announcements', { token: exitedToken })).status, 403);

  // 4c. Viewer-only role -> can GET (with accurate permissions payload), denied 403 on mutations
  const viewerList = await req('GET', '/api/admin/announcements', { token: viewerToken });
  assert.equal(viewerList.status, 200);
  assert.deepEqual(viewerList.body.permissions, {
    view: true,
    create: false,
    edit: false,
    delete: false,
  });
  assert.equal(
    (await req('POST', '/api/admin/announcements', { token: viewerToken, body: {} })).status,
    403
  );
  assert.equal(
    (await req('PATCH', '/api/admin/announcements/1', { token: viewerToken, body: {} })).status,
    403
  );
  assert.equal(
    (await req('PATCH', '/api/admin/announcements/1/pin', { token: viewerToken, body: {} })).status,
    403
  );
  assert.equal(
    (await req('POST', '/api/admin/announcements/1/publish', { token: viewerToken })).status,
    403
  );
  assert.equal(
    (await req('POST', '/api/admin/announcements/1/archive', { token: viewerToken })).status,
    403
  );
  assert.equal(
    (await req('DELETE', '/api/admin/announcements/1', { token: viewerToken })).status,
    403
  );

  // 4d. Fail-closed DB outage -> 503
  state.failAuthDb = true;
  assert.equal((await req('GET', '/api/admin/announcements', { token: adminToken })).status, 503);
  state.failAuthDb = false;

  // 4e. Validation checks (400)
  const badCases = [
    { title: 'Hi', content: 'Valid message body text' }, // title too short
    { title: 'Valid title', content: 'Short' }, // content too short
    { title: null, content: 'Valid message body text' }, // null coercion guard
    { title: 'Valid title', content: 'Valid message body text', category: 'InvalidCat' },
    { title: 'Valid title', content: 'Valid message body text', priority: 'Critical' },
    { title: 'Valid title', content: 'Valid message body text', status: 'Pending' },
    { title: 'Valid title', content: 'Valid message body text', audience: 'A'.repeat(101) },
    {
      title: 'Valid title',
      content: 'Valid message body text',
      publishDate: '2026-02-31',
    }, // invalid calendar date rollover
    {
      title: 'Valid title',
      content: 'Valid message body text',
      publishDate: '2026-12-20',
      expiryDate: '2026-12-10',
    }, // expiry before publish
  ];
  for (const payload of badCases) {
    const r = await req('POST', '/api/admin/announcements', { token: adminToken, body: payload });
    assert.equal(r.status, 400, `Expected 400 for payload ${JSON.stringify(payload)}`);
  }

  // 4f. Same-day expiry with omitted publishDate succeeds!
  const today = new Date().toISOString().slice(0, 10);
  const sameDayRes = await req('POST', '/api/admin/announcements', {
    token: adminToken,
    body: {
      title: 'Same-day maintenance notice',
      content: 'Database maintenance completes today before midnight.',
      expiryDate: today,
      id: 999, // mass-assignment attempt
      createdById: 999, // mass-assignment attempt
      updatedById: 999, // mass-assignment attempt
    },
  });
  assert.equal(sameDayRes.status, 201);
  const created1 = sameDayRes.body.announcement;
  assert.equal(created1.id, 1, 'Server must ignore client-provided id');
  assert.equal(created1.createdById, 1, 'Server must derive createdById from req.user.id');
  assert.equal(created1.updatedById, 1, 'Server must derive updatedById from req.user.id');
  assert.equal(created1.createdByName, 'Ada Admin');

  // 4g. Create second announcement (Published, Pinned, Urgent, Payroll)
  const create2 = await req('POST', '/api/admin/announcements', {
    token: adminToken,
    body: {
      title: 'December Payroll Cut-off',
      content: 'Please submit all reimbursement claims by 26 December.',
      category: 'Payroll',
      audience: 'Employees',
      priority: 'Urgent',
      status: 'Published',
      pinned: true,
      publishDate: '2026-12-26',
    },
  });
  assert.equal(create2.status, 201);
  const created2 = create2.body.announcement;

  // 4h. Detail & null-coercion on PATCH
  const detail = await req('GET', `/api/admin/announcements/${created1.id}`, { token: adminToken });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.announcement.title, 'Same-day maintenance notice');
  assert.equal(
    (await req('PATCH', `/api/admin/announcements/${created1.id}`, { token: adminToken, body: { title: null } })).status,
    400
  );

  // 4i. Update Draft
  const upd = await req('PATCH', `/api/admin/announcements/${created1.id}`, {
    token: adminToken,
    body: { title: 'Updated maintenance notice', priority: 'High' },
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.announcement.priority, 'High');

  // 4j. Pin/Unpin Draft
  const pinRes = await req('PATCH', `/api/admin/announcements/${created1.id}/pin`, {
    token: adminToken,
    body: { pinned: true },
  });
  assert.equal(pinRes.status, 200);
  assert.equal(pinRes.body.announcement.pinned, true);

  const unpinRes = await req('PATCH', `/api/admin/announcements/${created1.id}/pin`, {
    token: adminToken,
    body: {},
  });
  assert.equal(unpinRes.status, 200);
  assert.equal(unpinRes.body.announcement.pinned, false);

  // 4k. Publish & Invalid Transition Guards (409)
  const pubRes = await req('POST', `/api/admin/announcements/${created2.id}/publish`, { token: adminToken });
  assert.equal(pubRes.status, 200);

  const revertPub = await req('PATCH', `/api/admin/announcements/${created2.id}`, {
    token: adminToken,
    body: { status: 'Draft' },
  });
  assert.equal(revertPub.status, 409);

  // Deleting Published -> 409
  assert.equal(
    (await req('DELETE', `/api/admin/announcements/${created2.id}`, { token: adminToken })).status,
    409
  );

  // Archive -> 200; Reverting Archived -> Draft -> 409; Deleting Archived -> 409
  const archRes = await req('POST', `/api/admin/announcements/${created2.id}/archive`, { token: adminToken });
  assert.equal(archRes.status, 200);
  assert.equal(archRes.body.announcement.status, 'Archived');
  assert.equal(
    (await req('PATCH', `/api/admin/announcements/${created2.id}`, { token: adminToken, body: { status: 'Draft' } })).status,
    409
  );
  assert.equal(
    (await req('DELETE', `/api/admin/announcements/${created2.id}`, { token: adminToken })).status,
    409
  );

  // 4l. Filtering, search, invalid status filter, and pagination
  assert.equal(
    (await req('GET', '/api/admin/announcements?status=Bogus', { token: adminToken })).status,
    400
  );
  const filtered = await req(
    'GET',
    '/api/admin/announcements?category=Payroll&priority=Urgent&status=Archived&search=cut-off&page=1&pageSize=1',
    { token: adminToken }
  );
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.announcements.length, 1);
  assert.equal(filtered.body.announcements[0].id, created2.id);
  assert.equal(filtered.body.counts.total, 2);
  assert.equal(filtered.body.counts.drafts, 1);
  assert.equal(filtered.body.counts.archived, 1);
  assert.equal(filtered.body.pagination.pageSize, 1);

  // pageSize capped at 100
  const capped = await req('GET', '/api/admin/announcements?pageSize=999', { token: adminToken });
  assert.equal(capped.body.pagination.pageSize, 100);

  // 4m. Delete Draft -> 200
  const delRes = await req('DELETE', `/api/admin/announcements/${created1.id}`, { token: adminToken });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.deleted, true);

  // 4n. Audit Log Coverage Check
  const actions = state.auditLogs.map((l) => l.action);
  for (const expectedAction of ['Created', 'Updated', 'Pinned', 'Unpinned', 'Published', 'Archived', 'Deleted']) {
    assert.ok(actions.includes(expectedAction), `Missing audit log for action "${expectedAction}"`);
  }
  for (const entry of state.auditLogs) {
    assert.equal(entry.module, 'Announcements');
    assert.equal(entry.entityType, 'Announcement');
    assert.match(entry.recordId, /^ANN-\d+$/);
    assert.equal(entry.actorId, 1);
    assert.equal(entry.actorEmail, 'admin@zyra.test');
    assert.doesNotMatch(JSON.stringify(entry), /passwordHash|sid-admin/);
  }

  // 4o. Strict audit failure convention (returns 500 if audit write throws)
  state.failAuditWrite = true;
  const auditFailRes = await req('POST', '/api/admin/announcements', {
    token: adminToken,
    body: {
      title: 'Audit outage test',
      content: 'Verifies strict audit failure propagates cleanly.',
    },
  });
  assert.equal(auditFailRes.status, 500);
  state.failAuditWrite = false;
});

// ---------------------------------------------------------------------------
// 5. Frontend Integration, Demo Mode & Design-Token Static Checks
// ---------------------------------------------------------------------------
test('Frontend integration: API mode avoids mock fallback, Demo mode preserved, RBAC UI visibility & tokens enforced', () => {
  const store = fs.readFileSync(ADMIN_STORE_PATH, 'utf8');
  const page = fs.readFileSync(ANNOUNCEMENTS_PAGE_PATH, 'utf8');
  const modal = fs.readFileSync(ANNOUNCEMENT_MODAL_PATH, 'utf8');
  const dashboard = fs.readFileSync(DASHBOARD_PAGE_PATH, 'utf8');
  const css = fs.readFileSync(ADMIN_CSS_PATH, 'utf8');

  // API mode initializes empty, guards demo cache, tracks permissions & archived count
  assert.match(store, /const \[announcements, setAnnouncements\] = useState\(\(\) => \{\s*if \(isApiMode\(\)\) \{\s*return \[\];/s);
  assert.match(store, /if \(!isApiMode\(\)\) \{\s*demoAnnouncementsCache = announcements;/s);
  assert.match(store, /announcementPermissions/);
  assert.match(store, /archived: \(prev\.archived \|\| 0\) \+ \(created\.status === 'Archived' \? 1 : 0\)/);

  // Permission-based UI visibility on AnnouncementsPage
  assert.match(page, /canCreate = !isApi \|\| Boolean\(announcementPermissions\?\.create\)/);
  assert.match(page, /canEdit = !isApi \|\| Boolean\(announcementPermissions\?\.edit\)/);
  assert.match(page, /canDelete = !isApi \|\| Boolean\(announcementPermissions\?\.delete\)/);
  assert.match(page, /Read-only access/);
  assert.match(page, /Access restricted/);

  // Modal validates max length & clears form error
  assert.match(modal, /cleanTitle\.length > 160/);
  assert.match(modal, /cleanDetail\.length > 5000/);
  assert.match(modal, /delete next\.form/);

  // Dynamic persistence subtitle on AdminDashboardPage
  assert.match(dashboard, /dataMode === 'api' \? 'API \/ Database' : 'session only'/);

  // No hardcoded hex colors in Announcements UI files
  assert.doesNotMatch(page, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(modal, /#[0-9a-fA-F]{3,8}\b/);

  // Responsive pagination CSS exists
  assert.match(css, /\.admin-pagination\s*\{/);
  assert.match(css, /flex-direction:\s*column/);
});
