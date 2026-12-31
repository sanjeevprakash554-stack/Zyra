/**
 * Zyra HRMS — Phase 10.1 Permanent Backend Test Suite: Auth, Sessions, RBAC & Cross-Portal Security
 *
 * NOTE: Runs against an in-memory mock-Prisma layer (NOT live PostgreSQL).
 * For real PostgreSQL validation, use `npm run test:integration` with TEST_DATABASE_URL.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-10-auth-test-jwt-secret-min-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const {
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  ALL_PERMISSION_KEYS,
  hasPermissionKey,
} = require('../src/middleware/permission.middleware');

function createAuthMockContext(passwordHash) {
  const users = new Map([
    [
      1,
      {
        id: 1,
        fullName: 'Ada Admin',
        email: 'admin@zyra.test',
        passwordHash,
        role: 'admin',
        department: 'Management',
        jobTitle: 'Managing Director',
        employmentStatus: 'active',
        customRoleId: 1,
        lastLoginAt: null,
      },
    ],
    [
      2,
      {
        id: 2,
        fullName: 'Helen HR',
        email: 'hr@zyra.test',
        passwordHash,
        role: 'hr',
        department: 'Human Resources',
        jobTitle: 'HR Manager',
        employmentStatus: 'active',
        customRoleId: 2,
        lastLoginAt: null,
      },
    ],
    [
      3,
      {
        id: 3,
        fullName: 'Sam Employee',
        email: 'user@zyra.test',
        passwordHash,
        role: 'user',
        department: 'Engineering',
        jobTitle: 'Developer',
        employmentStatus: 'active',
        customRoleId: 3,
        lastLoginAt: null,
      },
    ],
    [
      4,
      {
        id: 4,
        fullName: 'Evan Exited',
        email: 'exited@zyra.test',
        passwordHash,
        role: 'user',
        department: 'Engineering',
        jobTitle: 'Former Developer',
        employmentStatus: 'exited',
        customRoleId: 3,
        lastLoginAt: null,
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
        code: 'HR_ROLE',
        name: 'HR Executive',
        systemRole: 'hr',
        isSystem: true,
        status: 'Active',
        permissions: [
          { permission: { key: 'Dashboard:View', module: 'Dashboard', action: 'View' } },
          { permission: { key: 'Attendance:View', module: 'Attendance', action: 'View' } },
        ],
      },
    ],
    [
      3,
      {
        id: 3,
        code: 'EMP_ROLE',
        name: 'Employee',
        systemRole: 'user',
        isSystem: true,
        status: 'Active',
        permissions: [
          { permission: { key: 'Dashboard:View', module: 'Dashboard', action: 'View' } },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  const auditLogs = [];
  let nextSessionId = 1;
  let nextAuditId = 1;

  const findUserByWhere = (where = {}) => {
    if (where.id !== undefined) return users.get(where.id) || null;
    if (where.email !== undefined) {
      for (const u of users.values()) {
        if (u.email === where.email) return u;
      }
    }
    return null;
  };

  const attachCustomRole = (u) => {
    if (!u) return null;
    return { ...u, customRole: u.customRoleId ? roleDefs.get(u.customRoleId) || null : null };
  };

  return {
    users,
    sessions,
    auditLogs,
    seedSession(userId, sessionId, overrides = {}) {
      const s = {
        id: nextSessionId++,
        sessionId,
        userId,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 3600000),
        createdAt: new Date(),
        ...overrides,
      };
      sessions.set(sessionId, s);
      return s;
    },
    signToken(userId, sid) {
      const u = users.get(userId);
      return jwt.sign({ id: u.id, role: u.role, email: u.email, sid }, ENV.JWT_SECRET, {
        expiresIn: '1h',
      });
    },
    install(targetPrisma) {
      const originals = {
        transaction: targetPrisma.$transaction,
        userFindUnique: targetPrisma.user.findUnique,
        userUpdate: targetPrisma.user.update,
        userSessionCreate: targetPrisma.userSession.create,
        userSessionFindUnique: targetPrisma.userSession.findUnique,
        userSessionUpdateMany: targetPrisma.userSession.updateMany,
        roleDefFindUnique: targetPrisma.roleDefinition.findUnique,
        auditCreate: targetPrisma.auditLog.create,
      };

      targetPrisma.$transaction = async (fn) => fn(targetPrisma);
      targetPrisma.user.findUnique = async ({ where }) => attachCustomRole(findUserByWhere(where));
      targetPrisma.user.update = async ({ where, data, select }) => {
        const u = findUserByWhere(where);
        if (!u) return null;
        Object.assign(u, data);
        if (!select) return u;
        const out = {};
        for (const [k, include] of Object.entries(select)) {
          if (include) out[k] = u[k];
        }
        return out;
      };
      targetPrisma.userSession.create = async ({ data }) => {
        const s = { id: nextSessionId++, createdAt: new Date(), revokedAt: null, ...data };
        sessions.set(s.sessionId, s);
        return s;
      };
      targetPrisma.userSession.findUnique = async ({ where }) => {
        const s = sessions.get(where.sessionId);
        if (!s) return null;
        return { ...s, user: users.get(s.userId) || null };
      };
      targetPrisma.userSession.updateMany = async ({ where, data }) => {
        let count = 0;
        for (const s of sessions.values()) {
          if (where.sessionId && s.sessionId !== where.sessionId) continue;
          if (where.userId && s.userId !== where.userId) continue;
          if (where.revokedAt === null && s.revokedAt !== null) continue;
          Object.assign(s, data);
          count += 1;
        }
        return { count };
      };
      targetPrisma.roleDefinition.findUnique = async ({ where }) => roleDefs.get(where.id) || null;
      targetPrisma.auditLog.create = async ({ data }) => {
        const row = { id: nextAuditId++, createdAt: new Date(), ...data };
        auditLogs.push(row);
        return row;
      };

      return () => {
        targetPrisma.$transaction = originals.transaction;
        targetPrisma.user.findUnique = originals.userFindUnique;
        targetPrisma.user.update = originals.userUpdate;
        targetPrisma.userSession.create = originals.userSessionCreate;
        targetPrisma.userSession.findUnique = originals.userSessionFindUnique;
        targetPrisma.userSession.updateMany = originals.userSessionUpdateMany;
        targetPrisma.roleDefinition.findUnique = originals.roleDefFindUnique;
        targetPrisma.auditLog.create = originals.auditCreate;
      };
    },
  };
}

test('Permission registry maintains canonical 13 x 7 = 91 keys and hasPermissionKey enforces exact grants', () => {
  assert.equal(PERMISSION_MODULES.length, 13);
  assert.equal(PERMISSION_ACTIONS.length, 7);
  assert.equal(ALL_PERMISSION_KEYS.length, 91);

  const authCtx = { ok: true, permissionKeys: new Set(['Settings:View', 'Audit Logs:View']) };
  assert.equal(hasPermissionKey(authCtx, 'Settings:View'), true);
  assert.equal(hasPermissionKey(authCtx, 'Settings:Edit'), false);
  assert.equal(hasPermissionKey(authCtx, 'Audit Logs:Export'), false);
  assert.equal(hasPermissionKey({ ok: false, permissionKeys: new Set(['Settings:View']) }, 'Settings:View'), false);
  assert.equal(hasPermissionKey(null, 'Settings:View'), false);
});

test('Auth, session lifecycle, security headers, and cross-portal RBAC isolation work end-to-end (mock-Prisma)', async () => {
  const passwordHash = await bcrypt.hash('StrongPass!123', 4);
  const ctx = createAuthMockContext(passwordHash);
  const restore = ctx.install(prisma);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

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
    // 1. Health endpoint & baseline security headers
    const healthRes = await call('/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.ok(healthRes.headers.get('referrer-policy'));
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');

    // 2. Login validation & invalid credentials
    assert.equal((await call('/auth/login', { method: 'POST', body: {} })).status, 400);
    assert.equal(
      (await call('/auth/login', { method: 'POST', body: { email: 'nobody@zyra.test', password: 'wrong' } })).status,
      401
    );
    assert.equal(
      (await call('/auth/login', { method: 'POST', body: { email: 'admin@zyra.test', password: 'wrong' } })).status,
      401
    );
    assert.equal(
      (await call('/auth/login', { method: 'POST', body: { email: 'exited@zyra.test', password: 'StrongPass!123' } })).status,
      403
    );

    // 3. Valid login creates session & audit log; passwordHash never returned
    const loginRes = await call('/auth/login', {
      method: 'POST',
      body: { email: 'admin@zyra.test', password: 'StrongPass!123' },
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
    assert.equal('passwordHash' in loginData.user, false);
    const adminToken = loginData.token;

    const sessionOk = await call('/auth/session', { token: adminToken });
    assert.equal(sessionOk.status, 200);

    // 4. Logout revokes session; reused token gets 401
    assert.equal((await call('/auth/logout', { method: 'POST', token: adminToken })).status, 200);
    assert.equal((await call('/auth/session', { token: adminToken })).status, 401);

    // 5. Missing, invalid, and expired tokens rejected
    assert.equal((await call('/auth/session')).status, 401);
    assert.equal((await call('/auth/session', { token: 'invalid.jwt.token' })).status, 401);

    ctx.seedSession(3, 'expired-sid', { expiresAt: new Date(Date.now() - 10000) });
    const expiredToken = ctx.signToken(3, 'expired-sid');
    assert.equal((await call('/auth/session', { token: expiredToken })).status, 401);

    // 6. Cross-portal isolation: User & HR denied Admin endpoints; User denied HR endpoints
    ctx.seedSession(2, 'hr-sid');
    ctx.seedSession(3, 'user-sid');
    const hrToken = ctx.signToken(2, 'hr-sid');
    const userToken = ctx.signToken(3, 'user-sid');

    assert.equal((await call('/admin/settings', { token: userToken })).status, 403);
    assert.equal((await call('/admin/audit-logs', { token: userToken })).status, 403);
    assert.equal((await call('/admin/employees', { token: userToken })).status, 403);
    assert.equal((await call('/admin/settings', { token: hrToken })).status, 403);
    assert.equal((await call('/admin/audit-logs', { token: hrToken })).status, 403);
    assert.equal((await call('/hr/employees', { token: userToken })).status, 403);
    assert.equal((await call('/hr/payroll', { token: userToken })).status, 403);

    // 7. Fail-closed 503 when session DB throws
    const prevFind = prisma.userSession.findUnique;
    prisma.userSession.findUnique = async () => {
      throw new Error('DB_DOWN');
    };
    const outageRes = await call('/auth/session', { token: hrToken });
    assert.equal(outageRes.status, 503);
    prisma.userSession.findUnique = prevFind;

    // 8. Verify login/logout/failed login generated audit records with zero password leaks
    const actions = ctx.auditLogs.map((a) => a.action);
    assert.ok(actions.includes('Login'));
    assert.ok(actions.includes('Logout'));
    assert.ok(actions.includes('Login Failed'));
    assert.ok(actions.includes('Login Blocked'));
    assert.doesNotMatch(JSON.stringify(ctx.auditLogs), /StrongPass!123/);
  } finally {
    server.close();
    restore();
  }
});
