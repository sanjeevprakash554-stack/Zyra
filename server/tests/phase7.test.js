/**
 * Zyra HRMS — Phase 7 Complete Admin Database Persistence Test Suite
 *
 * NOTE: Runtime HTTP/RBAC/audit/transaction tests run against an in-memory
 * mock-Prisma layer (NOT a live PostgreSQL instance). Real PostgreSQL migration
 * and browser E2E checks remain separate validation steps when infrastructure
 * is available.
 *
 * Usage (from server/):
 *   node --test tests/phase7.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');

// Use isolated temp dir for project document storage tests
const TMP_DOC_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'zyra-phase7-docs-'));
process.env.DOCUMENT_STORAGE_DIR = TMP_DOC_DIR;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-7-test-jwt-secret-key-minimum-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const { ALL_PERMISSION_KEYS } = require('../src/middleware/permission.middleware');
const { resolveSafeStoragePath, validateUploadedDocument } = require('../src/utils/fileStorage');

const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.join(ROOT, 'server', 'prisma', 'schema.prisma');
const MIGRATION_PATH = path.join(
  ROOT,
  'server',
  'prisma',
  'migrations',
  '20261231120000_phase7_complete_admin_persistence',
  'migration.sql'
);

function signToken(id, sid) {
  return jwt.sign({ id, sid }, ENV.JWT_SECRET, { expiresIn: '1h' });
}

function createPhase7MockState() {
  return {
    users: [
      {
        id: 1,
        fullName: 'Ada Admin',
        organizationName: 'Zyra',
        email: 'admin@zyra.test',
        passwordHash: 'hashed-secret',
        role: 'admin',
        department: 'Management',
        departmentId: 1,
        jobTitle: 'Managing Director',
        designationId: 1,
        customRoleId: 1,
        monthlySalary: 80000,
        joiningDate: new Date('2025-01-01'),
        leavingDate: null,
        employmentStatus: 'active',
        phone: '+91 98400 11111',
        employmentType: 'Full-time',
        workLocation: 'Office',
        managerName: null,
        dateOfBirth: null,
        gender: 'Prefer not to say',
        address: 'Chennai',
        emergencyContact: null,
        avatarUrl: null,
        presentDays: 20,
        paidLeaves: 2,
        holidays: 2,
        halfDays: 0,
        lastLoginAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 2,
        fullName: 'Vera Viewer',
        organizationName: 'Zyra',
        email: 'viewer@zyra.test',
        passwordHash: 'hashed-secret',
        role: 'hr',
        department: 'Human Resources',
        departmentId: 2,
        jobTitle: 'HR Executive',
        designationId: 2,
        customRoleId: 2,
        monthlySalary: 40000,
        joiningDate: new Date('2025-03-01'),
        leavingDate: null,
        employmentStatus: 'active',
        presentDays: 18,
        paidLeaves: 1,
        holidays: 2,
        halfDays: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    roleDefs: new Map([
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
          code: 'READ_ONLY',
          name: 'Read Only',
          systemRole: 'hr',
          isSystem: false,
          status: 'Active',
          permissions: [
            { permission: { key: 'Settings:View', module: 'Settings', action: 'View' } },
            { permission: { key: 'Finance & Payroll:View', module: 'Finance & Payroll', action: 'View' } },
            { permission: { key: 'Tasks & Projects:View', module: 'Tasks & Projects', action: 'View' } },
          ],
        },
      ],
    ]),
    sessions: new Map([
      ['sid-admin', { id: 1, sessionId: 'sid-admin', userId: 1, expiresAt: new Date(Date.now() + 3600_000), revokedAt: null, createdAt: new Date() }],
      ['sid-viewer', { id: 2, sessionId: 'sid-viewer', userId: 2, expiresAt: new Date(Date.now() + 3600_000), revokedAt: null, createdAt: new Date() }],
    ]),
    settings: null,
    projects: [{ id: 10, name: 'Zyra Platform', documentType: 'Service agreement' }],
    milestones: [{ id: 100, projectId: 10, title: 'Phase 1 Sign-off', amount: 250000, status: 'Paid' }],
    documents: [],
    expenses: [],
    payrollRuns: [],
    payrollRunItems: [],
    payments: [
      {
        id: 50,
        userId: 2,
        type: 'Salary',
        amount: 40000,
        dueDate: '2026-12-30',
        status: 'Pending',
        paidAt: null,
        failureReason: null,
        retryCount: 0,
        lastRetryAt: null,
        retryHistory: null,
        resolvedAt: null,
        resolvedById: null,
        resolutionNote: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    leaves: [
      {
        id: 70,
        userId: 2,
        leaveType: 'Casual',
        dates: '2026-12-28 to 2026-12-29',
        startDate: new Date('2026-12-28'),
        endDate: new Date('2026-12-29'),
        days: 2,
        reason: 'Family trip',
        status: 'Pending',
        reviewedBy: null,
        reviewedById: null,
        reviewedAt: null,
        remark: null,
        rejectionReason: null,
        cancelledAt: null,
        cancellationReason: null,
        balanceDeducted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    auditLogs: [],
    nextId: 1000,
  };
}

function attachMockPrisma(state) {
  const keys = [
    '$transaction',
    'userSession',
    'user',
    'systemSetting',
    'project',
    'projectMilestone',
    'projectDocument',
    'expense',
    'payrollRun',
    'payment',
    'leaveRequest',
    'auditLog',
  ];
  const originals = {};
  for (const k of keys) originals[k] = prisma[k];

  const miniUser = (id) => {
    const u = state.users.find((x) => x.id === id);
    return u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
  };

  prisma.$transaction = async (fn) => fn(prisma);

  prisma.userSession = {
    findUnique: async ({ where }) => {
      const s = state.sessions.get(where.sessionId);
      if (!s) return null;
      const u = state.users.find((x) => x.id === s.userId);
      return { ...s, user: u ? { id: u.id, email: u.email, role: u.role, fullName: u.fullName, employmentStatus: u.employmentStatus } : null };
    },
  };

  prisma.user = {
    findUnique: async ({ where }) => {
      const u = state.users.find((x) => (where.id !== undefined ? x.id === where.id : x.email === where.email));
      if (!u) return null;
      return { ...u, customRole: u.customRoleId ? state.roleDefs.get(u.customRoleId) || null : null };
    },
    findMany: async ({ where = {} } = {}) =>
      state.users
        .filter((u) => {
          if (where.employmentStatus === 'on_leave') return u.employmentStatus === 'on_leave';
          if (where.employmentStatus === 'exited') return u.employmentStatus === 'exited';
          if (where.employmentStatus?.not) return u.employmentStatus !== where.employmentStatus.not;
          if (where.employmentStatus?.notIn) return !where.employmentStatus.notIn.includes(u.employmentStatus);
          return true;
        })
        .map((u) => ({ ...u, customRole: u.customRoleId ? state.roleDefs.get(u.customRoleId) || null : null })),
    update: async ({ where, data }) => {
      const idx = state.users.findIndex((u) => u.id === where.id);
      const u = { ...state.users[idx] };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && 'increment' in v) u[k] = Number(u[k] || 0) + v.increment;
        else u[k] = v;
      }
      u.updatedAt = new Date();
      state.users[idx] = u;
      return { ...u, customRole: u.customRoleId ? state.roleDefs.get(u.customRoleId) || null : null };
    },
  };

  prisma.systemSetting = {
    findUnique: async () => (state.settings ? { ...state.settings, updatedBy: miniUser(state.settings.updatedById) } : null),
    upsert: async ({ create, update }) => {
      const now = new Date();
      if (!state.settings) {
        state.settings = { id: 1, ...create, createdAt: now, updatedAt: now };
      } else {
        const cleanUpdate = { ...update };
        if (cleanUpdate.key === undefined) delete cleanUpdate.key;
        state.settings = { ...state.settings, ...cleanUpdate, updatedAt: now };
      }
      return { ...state.settings, updatedBy: miniUser(state.settings.updatedById) };
    },
  };

  prisma.project = {
    findUnique: async ({ where }) => state.projects.find((p) => p.id === where.id) || null,
  };

  prisma.projectMilestone = {
    findUnique: async ({ where }) => state.milestones.find((m) => m.id === where.id) || null,
  };

  prisma.projectDocument = {
    findMany: async ({ where = {} } = {}) =>
      state.documents
        .filter((d) => (where.projectId ? d.projectId === where.projectId : true))
        .map((d) => ({
          ...d,
          uploadedBy: miniUser(d.uploadedById),
          milestone: state.milestones.find((m) => m.id === d.milestoneId) || null,
        })),
    findUnique: async ({ where }) => {
      const d = state.documents.find((x) => x.id === where.id);
      if (!d) return null;
      return {
        ...d,
        uploadedBy: miniUser(d.uploadedById),
        milestone: state.milestones.find((m) => m.id === d.milestoneId) || null,
        project: state.projects.find((p) => p.id === d.projectId) || null,
      };
    },
    create: async ({ data }) => {
      const now = new Date();
      const row = { id: state.nextId++, ...data, createdAt: now, updatedAt: now };
      state.documents.push(row);
      return {
        ...row,
        uploadedBy: miniUser(row.uploadedById),
        milestone: state.milestones.find((m) => m.id === row.milestoneId) || null,
      };
    },
    delete: async ({ where }) => {
      const idx = state.documents.findIndex((x) => x.id === where.id);
      const [removed] = state.documents.splice(idx, 1);
      return removed;
    },
  };

  const hydrateExpense = (e) => ({
    ...e,
    submittedBy: miniUser(e.submittedById),
    approvedBy: miniUser(e.approvedById),
    project: state.projects.find((p) => p.id === e.projectId) || null,
  });
  prisma.expense = {
    count: async ({ where = {} } = {}) =>
      state.expenses.filter((e) => (where.status ? e.status === where.status : true)).length,
    findMany: async ({ where = {} } = {}) =>
      state.expenses
        .filter((e) => (where.status ? e.status === where.status : true))
        .filter((e) => (where.category ? e.category === where.category : true))
        .map(hydrateExpense),
    findUnique: async ({ where }) => {
      const e = state.expenses.find((x) => x.id === where.id);
      return e ? hydrateExpense(e) : null;
    },
    create: async ({ data }) => {
      const now = new Date();
      const row = { id: state.nextId++, ...data, createdAt: now, updatedAt: now };
      state.expenses.push(row);
      return hydrateExpense(row);
    },
    update: async ({ where, data }) => {
      const idx = state.expenses.findIndex((x) => x.id === where.id);
      const row = { ...state.expenses[idx], ...data, updatedAt: new Date() };
      state.expenses[idx] = row;
      return hydrateExpense(row);
    },
  };

  const hydrateRun = (r, includeItems = false) => ({
    ...r,
    createdBy: miniUser(r.createdById),
    approvedBy: miniUser(r.approvedById),
    ...(includeItems ? { items: state.payrollRunItems.filter((i) => i.payrollRunId === r.id) } : {}),
  });
  prisma.payrollRun = {
    findMany: async () => state.payrollRuns.map((r) => hydrateRun(r, false)),
    findUnique: async ({ where, include }) => {
      const r = state.payrollRuns.find((x) => (where.id !== undefined ? x.id === where.id : x.period === where.period));
      return r ? hydrateRun(r, Boolean(include?.items)) : null;
    },
    create: async ({ data }) => {
      const { items, ...rest } = data;
      const now = new Date();
      const run = { id: state.nextId++, ...rest, createdAt: now, updatedAt: now };
      state.payrollRuns.push(run);
      const createdItems = (items?.create || []).map((i) => {
        const rec = { id: state.nextId++, payrollRunId: run.id, ...i, createdAt: now, updatedAt: now };
        state.payrollRunItems.push(rec);
        return rec;
      });
      return { ...hydrateRun(run, false), items: createdItems };
    },
    update: async ({ where, data }) => {
      const idx = state.payrollRuns.findIndex((x) => x.id === where.id);
      const row = { ...state.payrollRuns[idx], ...data, updatedAt: new Date() };
      state.payrollRuns[idx] = row;
      return hydrateRun(row, false);
    },
  };

  const hydratePayment = (p) => ({
    ...p,
    user: miniUser(p.userId),
    resolvedBy: miniUser(p.resolvedById),
  });
  prisma.payment = {
    findMany: async ({ where = {} } = {}) =>
      state.payments
        .filter((p) => {
          if (where.type && p.type !== where.type) return false;
          if (where.status && p.status !== where.status) return false;
          if (Array.isArray(where.OR)) {
            return where.OR.some((c) => {
              if (c.status && p.status === c.status) return true;
              if (c.retryCount?.gt !== undefined && Number(p.retryCount || 0) > c.retryCount.gt) return true;
              if (c.resolvedAt?.not === null && p.resolvedAt !== null) return true;
              return false;
            });
          }
          return true;
        })
        .map(hydratePayment),
    findUnique: async ({ where }) => {
      const p = state.payments.find((x) => x.id === where.id);
      return p ? hydratePayment(p) : null;
    },
    update: async ({ where, data }) => {
      const idx = state.payments.findIndex((x) => x.id === where.id);
      const row = { ...state.payments[idx], ...data, updatedAt: new Date() };
      state.payments[idx] = row;
      return hydratePayment(row);
    },
  };

  const hydrateLeave = (l) => ({
    ...l,
    user: state.users.find((u) => u.id === l.userId) || null,
  });
  prisma.leaveRequest = {
    findMany: async ({ where = {} } = {}) =>
      state.leaves
        .filter((l) => (where.status ? l.status === where.status : true))
        .map(hydrateLeave),
    findUnique: async ({ where }) => {
      const l = state.leaves.find((x) => x.id === where.id);
      return l ? hydrateLeave(l) : null;
    },
    update: async ({ where, data }) => {
      const idx = state.leaves.findIndex((x) => x.id === where.id);
      const row = { ...state.leaves[idx], ...data, updatedAt: new Date() };
      state.leaves[idx] = row;
      return hydrateLeave(row);
    },
  };

  prisma.auditLog = {
    create: async ({ data }) => {
      const entry = { id: state.auditLogs.length + 1, ...data, createdAt: new Date() };
      state.auditLogs.push(entry);
      return entry;
    },
  };

  return () => {
    for (const k of keys) prisma[k] = originals[k];
  };
}

// ---------------------------------------------------------------------------
// 1. Schema & Migration Verification
// ---------------------------------------------------------------------------
test('Phase 7 schema & migration: additive models, enums, relations, and zero destructive DDL', () => {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

  for (const model of ['SystemSetting', 'Expense', 'PayrollRun', 'PayrollRunItem', 'ProjectDocument']) {
    assert.match(schema, new RegExp(`model ${model}\\s*\\{`));
    assert.match(sql, new RegExp(`CREATE TABLE "${model}"`));
  }
  assert.match(sql, /ALTER TYPE "EmploymentStatus" ADD VALUE IF NOT EXISTS 'on_leave'/);
  assert.match(sql, /ALTER TYPE "LeaveStatus" ADD VALUE IF NOT EXISTS 'Cancelled'/);
  assert.match(sql, /ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'Failed'/);
  assert.match(sql, /CREATE TYPE "ExpenseStatus"/);
  assert.match(sql, /CREATE TYPE "PayrollRunStatus"/);
  assert.match(sql, /CREATE UNIQUE INDEX "SystemSetting_key_key"/);
  assert.match(sql, /CREATE UNIQUE INDEX "PayrollRun_year_month_key"/);
  const sqlWithoutComments = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(sqlWithoutComments, /\bDROP\s+TABLE\b|\bDROP\s+COLUMN\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
});

// ---------------------------------------------------------------------------
// 2. File Storage Security Unit Checks
// ---------------------------------------------------------------------------
test('File storage security: magic bytes enforced and path traversal blocked', () => {
  // Spoofed PDF rejected
  assert.throws(
    () =>
      validateUploadedDocument({
        originalname: 'evil.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from('not a real pdf payload'),
        size: 22,
      }),
    /does not match/i
  );

  // Path traversal blocked
  assert.throws(() => resolveSafeStoragePath('../secret.txt'), /Invalid storage filename/i);
  assert.throws(() => resolveSafeStoragePath('sub/file.pdf'), /Invalid storage filename/i);
});

// ---------------------------------------------------------------------------
// 3. End-to-End Phase 7 HTTP API Suite (Mock Prisma)
// ---------------------------------------------------------------------------
test('Phase 7 APIs: Settings, Expenses, Payroll Runs, Failed Payments, Project Docs, Extended User & Leave, Audit', async (t) => {
  const state = createPhase7MockState();
  const restore = attachMockPrisma(state);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    restore();
    fs.rmSync(TMP_DOC_DIR, { recursive: true, force: true });
  });

  const adminToken = signToken(1, 'sid-admin');
  const viewerToken = signToken(2, 'sid-viewer');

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

  // --- Auth & RBAC deny checks ---
  assert.equal((await req('GET', '/api/admin/settings')).status, 401);
  assert.equal((await req('PUT', '/api/admin/settings', { token: viewerToken, body: { organizationName: 'X' } })).status, 403);
  assert.equal((await req('POST', '/api/admin/expenses', { token: viewerToken, body: {} })).status, 403);
  assert.equal((await req('POST', '/api/admin/payroll-runs', { token: viewerToken, body: {} })).status, 403);
  assert.equal((await req('POST', '/api/admin/payments/50/retry', { token: viewerToken })).status, 403);

  // --- System Settings ---
  const getDef = await req('GET', '/api/admin/settings', { token: adminToken });
  assert.equal(getDef.status, 200);
  assert.equal(getDef.body.isDefault, true);
  assert.equal(getDef.body.settings.currency, 'INR');
  assert.equal(getDef.body.settings.mandatoryAttendanceAudit, true);

  // Invalid settings rejected
  assert.equal(
    (await req('PUT', '/api/admin/settings', { token: adminToken, body: { shiftStart: '18:00', shiftEnd: '09:00' } })).status,
    400
  );
  assert.equal(
    (await req('PUT', '/api/admin/settings', { token: adminToken, body: { supportEmail: 'bad-email' } })).status,
    400
  );

  // Attempt to disable locked audit logging or change currency -> forced ON / INR
  const putSet = await req('PUT', '/api/admin/settings', {
    token: adminToken,
    body: {
      organizationName: 'Zyra Enterprise',
      casualLeaveQuota: 10,
      medicalLeaveQuota: 8,
      annualLeaveQuota: 12,
      currency: 'USD',
      mandatoryAttendanceAudit: false,
    },
  });
  assert.equal(putSet.status, 200);
  assert.equal(putSet.body.settings.organizationName, 'Zyra Enterprise');
  assert.equal(putSet.body.settings.currency, 'INR');
  assert.equal(putSet.body.settings.mandatoryAttendanceAudit, true);

  const resetSet = await req('POST', '/api/admin/settings/reset', { token: adminToken });
  assert.equal(resetSet.status, 200);
  assert.equal(resetSet.body.settings.casualLeaveQuota, 8);

  // --- Expenses ---
  const expCreate = await req('POST', '/api/admin/expenses', {
    token: adminToken,
    body: {
      title: 'Cloud Hosting',
      category: 'Infrastructure',
      vendor: 'Cloud Co',
      amount: 18500,
      expenseDate: '2026-12-10',
      projectId: 10,
      status: 'Draft',
      submittedById: 999, // mass-assignment attempt
    },
  });
  assert.equal(expCreate.status, 201);
  const expId = expCreate.body.expense.id;
  assert.equal(expCreate.body.expense.submittedById, 1);

  assert.equal((await req('POST', `/api/admin/expenses/${expId}/submit`, { token: adminToken })).status, 200);
  assert.equal((await req('POST', `/api/admin/expenses/${expId}/reject`, { token: adminToken, body: {} })).status, 400); // reason required
  assert.equal((await req('POST', `/api/admin/expenses/${expId}/approve`, { token: adminToken })).status, 200);
  assert.equal((await req('PATCH', `/api/admin/expenses/${expId}`, { token: adminToken, body: { amount: 9999 } })).status, 409); // locked after approval
  assert.equal((await req('POST', `/api/admin/expenses/${expId}/mark-paid`, { token: adminToken })).status, 200);

  // --- Payroll Runs ---
  const prCreate = await req('POST', '/api/admin/payroll-runs', {
    token: adminToken,
    body: { month: 12, year: 2026, notes: 'December run' },
  });
  assert.equal(prCreate.status, 201);
  const runId = prCreate.body.run.id;
  assert.equal(prCreate.body.run.employeeCount, 2);
  assert.equal(prCreate.body.run.items.length, 2);

  // Duplicate period blocked
  assert.equal((await req('POST', '/api/admin/payroll-runs', { token: adminToken, body: { month: 12, year: 2026 } })).status, 409);
  // Invalid jump Draft -> Completed blocked
  assert.equal((await req('PATCH', `/api/admin/payroll-runs/${runId}/status`, { token: adminToken, body: { status: 'Completed' } })).status, 409);
  assert.equal((await req('PATCH', `/api/admin/payroll-runs/${runId}/status`, { token: adminToken, body: { status: 'Processing' } })).status, 200);
  assert.equal((await req('PATCH', `/api/admin/payroll-runs/${runId}/status`, { token: adminToken, body: { status: 'Approved' } })).status, 200);
  assert.equal((await req('PATCH', `/api/admin/payroll-runs/${runId}/status`, { token: adminToken, body: { status: 'Completed' } })).status, 200);

  // --- Failed Payments ---
  assert.equal((await req('PATCH', '/api/admin/payments/50/status', { token: adminToken, body: { status: 'Failed' } })).status, 400); // reason required
  const failRes = await req('PATCH', '/api/admin/payments/50/status', {
    token: adminToken,
    body: { status: 'Failed', failureReason: 'Account closed' },
  });
  assert.equal(failRes.status, 200);
  assert.equal(failRes.body.payment.status, 'Failed');

  const retryRes = await req('POST', '/api/admin/payments/50/retry', {
    token: adminToken,
    body: { note: 'Retrying after KYC update' },
  });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.body.payment.retryCount, 1);
  assert.equal(retryRes.body.payment.status, 'Pending');

  const resolveRes = await req('POST', '/api/admin/payments/50/resolve', {
    token: adminToken,
    body: { resolutionNote: 'Settled manually' },
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.body.payment.status, 'Paid');

  const failedHist = await req('GET', '/api/admin/payments/failed?includeResolved=true', { token: adminToken });
  assert.equal(failedHist.status, 200);
  assert.equal(failedHist.body.payments.length, 1);

  // --- Project Documents (Multipart Upload, Download, Delete) ---
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  const form = new FormData();
  form.append('file', new Blob([validPdf], { type: 'application/pdf' }), 'agreement.pdf');
  form.append('milestoneId', '100');
  const uploadRes = await fetch(`${baseUrl}/api/admin/projects/10/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form,
  });
  assert.equal(uploadRes.status, 201);
  const uploadJson = await uploadRes.json();
  const docId = uploadJson.document.id;
  assert.equal(uploadJson.document.milestoneId, 100);

  const docsList = await req('GET', '/api/admin/projects/10/documents', { token: viewerToken });
  assert.equal(docsList.status, 200);
  assert.equal(docsList.body.documents.length, 1);

  const dlRes = await fetch(`${baseUrl}/api/admin/documents/${docId}/download`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(dlRes.status, 200);
  assert.equal(dlRes.headers.get('x-content-type-options'), 'nosniff');
  assert.match(dlRes.headers.get('content-disposition'), /attachment;/);

  assert.equal((await req('DELETE', `/api/admin/documents/${docId}`, { token: viewerToken })).status, 403);
  assert.equal((await req('DELETE', `/api/admin/documents/${docId}`, { token: adminToken })).status, 200);
  assert.equal((await req('GET', `/api/admin/documents/${docId}/download`, { token: adminToken })).status, 404);

  // --- Extended User Fields & on_leave persistence ---
  const updUser = await req('PATCH', '/api/admin/employees/2', {
    token: adminToken,
    body: { phone: '+91 90000 22222', workLocation: 'Hybrid', employmentType: 'Full-time', status: 'On Leave' },
  });
  assert.equal(updUser.status, 200);
  assert.equal(updUser.body.employee.phone, '+91 90000 22222');
  assert.equal(updUser.body.employee.workLocation, 'Hybrid');
  assert.equal(updUser.body.employee.status, 'On Leave');

  const onLeaveList = await req('GET', '/api/admin/employees?status=On%20Leave', { token: adminToken });
  assert.equal(onLeaveList.status, 200);
  assert.equal(onLeaveList.body.employees.length, 1);

  // --- Extended Leave Fields & Transactional Balance Deduction / Refund ---
  assert.equal(
    (await req('PATCH', '/api/admin/leaves/70/details', { token: adminToken, body: { startDate: '2026-12-29', endDate: '2026-12-25' } })).status,
    400
  );
  const approveLeave = await req('PATCH', '/api/admin/leaves/70', {
    token: adminToken,
    body: { status: 'Approved', remark: 'Enjoy!' },
  });
  assert.equal(approveLeave.status, 200);
  assert.equal(approveLeave.body.leave.balanceDeducted, true);
  const userAfterApprove = state.users.find((u) => u.id === 2);
  assert.equal(userAfterApprove.paidLeaves, 3); // 1 baseline + 2 approved days

  const balances = await req('GET', '/api/admin/leaves/balances', { token: adminToken });
  const veraBal = balances.body.balances.find((b) => b.id === 2);
  assert.equal(veraBal.used, 3, 'Must NOT double-count deducted approved leave');

  const cancelLeave = await req('POST', '/api/admin/leaves/70/cancel', {
    token: adminToken,
    body: { reason: 'Employee withdrew request' },
  });
  assert.equal(cancelLeave.status, 200);
  assert.equal(cancelLeave.body.leave.status, 'Cancelled');
  assert.equal(state.users.find((u) => u.id === 2).paidLeaves, 1, 'Cancelled leave must refund paidLeaves');

  // --- Audit Log Coverage ---
  const auditActions = new Set(state.auditLogs.map((l) => l.action));
  for (const act of [
    'Updated',
    'Reset',
    'Expense Created',
    'Expense Submitted',
    'Expense Approved',
    'Expense Paid',
    'Payroll Run Created',
    'Payment Failed',
    'Payment Retried',
    'Payment Resolved',
    'Document Uploaded',
    'Document Deleted',
    'Approved',
    'Cancelled',
  ]) {
    assert.ok(auditActions.has(act), `Missing audit action "${act}"`);
  }
  assert.doesNotMatch(JSON.stringify(state.auditLogs), /hashed-secret|sid-admin/);
});

// ---------------------------------------------------------------------------
// 4. Frontend Integration & Portal Isolation Checks
// ---------------------------------------------------------------------------
test('Frontend Phase 7 integration: API wiring, Demo preservation, zero hardcoded hosts/hex colors', () => {
  const settingsPage = fs.readFileSync(path.join(ROOT, 'client/src/portals/admin/pages/SystemSettingsPage.jsx'), 'utf8');
  const financePage = fs.readFileSync(path.join(ROOT, 'client/src/portals/admin/pages/CompanyFinancePage.jsx'), 'utf8');
  const docModal = fs.readFileSync(path.join(ROOT, 'client/src/portals/admin/components/ProjectFinanceModal.jsx'), 'utf8');
  const finModals = fs.readFileSync(path.join(ROOT, 'client/src/portals/admin/components/FinanceModals.jsx'), 'utf8');

  assert.match(settingsPage, /API \/ Database/);
  assert.match(settingsPage, /refreshSystemSettings/);
  assert.match(settingsPage, /leaveApprovalRequired/);
  assert.match(docModal, /uploadProjectDocumentApi/);
  assert.match(docModal, /downloadProjectDocumentBlob/);
  assert.match(financePage, /ExpenseFormModal/);
  assert.match(financePage, /PayrollRunCreateModal/);
  assert.match(financePage, /handleRetryPayment/);
  assert.match(financePage, /handleResolvePayment/);

  for (const [name, content] of [
    ['SystemSettingsPage.jsx', settingsPage],
    ['CompanyFinancePage.jsx', financePage],
    ['ProjectFinanceModal.jsx', docModal],
    ['FinanceModals.jsx', finModals],
  ]) {
    assert.doesNotMatch(content, /http:\/\/localhost|https:\/\/.*onrender\.com/i, `Hardcoded API host in ${name}`);
    assert.doesNotMatch(content, /#[0-9a-fA-F]{3,8}\b/, `Hardcoded hex color in ${name}`);
  }
});
