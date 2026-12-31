/**
 * Zyra HRMS — Phase 10.1 Permanent Backend Test Suite: Core Admin Modules
 *
 * Covers Employees, Departments, Designations, Users & Roles, Attendance & View Logs,
 * Leave Workflows, Projects/Tasks, Finance/Payroll, and Reports.
 *
 * NOTE: Runs against an in-memory mock-Prisma layer (NOT live PostgreSQL).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-10-core-test-jwt-secret-min-32-chars';
process.env.NODE_ENV = 'test';

const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const app = require('../src/app');
const { ALL_PERMISSION_KEYS } = require('../src/middleware/permission.middleware');

function createCoreMockContext() {
  const users = new Map([
    [
      1,
      {
        id: 1,
        fullName: 'Ada Admin',
        email: 'admin@zyra.test',
        passwordHash: '$2b$10$SHOULD_NEVER_LEAK',
        role: 'admin',
        department: 'Management',
        jobTitle: 'Managing Director',
        departmentId: 1,
        designationId: 1,
        customRoleId: 1,
        monthlySalary: 90000,
        joiningDate: new Date('2025-01-01'),
        employmentStatus: 'active',
        presentDays: 20,
        paidLeaves: 2,
        holidays: 1,
        halfDays: 0,
      },
    ],
    [
      2,
      {
        id: 2,
        fullName: 'Arun Dev',
        email: 'arun@zyra.test',
        passwordHash: '$2b$10$SHOULD_NEVER_LEAK_2',
        role: 'user',
        department: 'Engineering',
        jobTitle: 'Developer',
        departmentId: 2,
        designationId: 2,
        customRoleId: 2,
        monthlySalary: 50000,
        joiningDate: new Date('2025-06-01'),
        employmentStatus: 'active',
        presentDays: 22,
        paidLeaves: 1,
        holidays: 1,
        halfDays: 1,
      },
    ],
  ]);
  let nextUserId = 3;

  const departments = new Map([
    [1, { id: 1, code: 'DEP-001', name: 'Management', description: 'Leadership', headId: 1, budget: 500000, status: 'Active', createdAt: new Date(), updatedAt: new Date() }],
    [2, { id: 2, code: 'DEP-002', name: 'Engineering', description: 'Product dev', headId: 1, budget: 800000, status: 'Active', createdAt: new Date(), updatedAt: new Date() }],
  ]);
  let nextDeptId = 3;

  const designations = new Map([
    [1, { id: 1, code: 'DES-001', name: 'Managing Director', description: '', departmentId: 1, level: 'Executive', minSalary: 70000, maxSalary: 150000, status: 'Active', createdAt: new Date(), updatedAt: new Date() }],
    [2, { id: 2, code: 'DES-002', name: 'Developer', description: '', departmentId: 2, level: 'Mid', minSalary: 35000, maxSalary: 80000, status: 'Active', createdAt: new Date(), updatedAt: new Date() }],
  ]);
  let nextDesigId = 3;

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
        code: 'EMP_ROLE',
        name: 'Employee',
        systemRole: 'user',
        isSystem: true,
        status: 'Active',
        permissions: [{ permission: { key: 'Dashboard:View', module: 'Dashboard', action: 'View' } }],
      },
    ],
  ]);

  const sessions = new Map([
    ['admin-sid', { id: 1, sessionId: 'admin-sid', userId: 1, revokedAt: null, expiresAt: new Date(Date.now() + 3600000), createdAt: new Date() }],
    ['emp-sid', { id: 2, sessionId: 'emp-sid', userId: 2, revokedAt: null, expiresAt: new Date(Date.now() + 3600000), createdAt: new Date() }],
  ]);

  const attendanceLogs = [
    { id: 1, userId: 2, workDate: new Date('2026-12-28'), checkInAt: new Date('2026-12-28T03:30:00Z'), checkOutAt: new Date('2026-12-28T12:30:00Z'), status: 'Present' },
  ];
  const viewLogs = [];
  const leaveRequests = [
    { id: 1, userId: 2, leaveType: 'Casual', dates: 'Dec 29 – Dec 30', startDate: new Date('2026-12-29'), endDate: new Date('2026-12-30'), days: 2, reason: 'Family', status: 'Pending', balanceDeducted: false, createdAt: new Date(), updatedAt: new Date() },
  ];
  const projects = [
    { id: 1, name: 'Zyra Core', documentType: 'Agreement', milestones: [{ id: 1, projectId: 1, title: 'Phase 1', amount: 150000, status: 'Paid' }], tasks: [{ id: 1, title: 'API Spec', status: 'Completed' }] },
  ];
  const payments = [
    { id: 1, userId: 2, type: 'Salary', amount: 50000, dueDate: '2026-12-30', status: 'Pending', retryCount: 0, createdAt: new Date(), updatedAt: new Date() },
  ];
  const auditLogs = [];
  let nextAuditId = 1;

  const withUserRelations = (u) => {
    if (!u) return null;
    return {
      ...u,
      departmentRef: u.departmentId ? departments.get(u.departmentId) || null : null,
      designationRef: u.designationId ? designations.get(u.designationId) || null : null,
      customRole: u.customRoleId ? roleDefs.get(u.customRoleId) || null : null,
    };
  };

  const signToken = (userId, sid) => {
    const u = users.get(userId);
    return jwt.sign({ id: u.id, role: u.role, email: u.email, sid }, ENV.JWT_SECRET, { expiresIn: '1h' });
  };

  return {
    users,
    departments,
    designations,
    sessions,
    viewLogs,
    auditLogs,
    signToken,
    install(targetPrisma) {
      const saved = {
        transaction: targetPrisma.$transaction,
        userFindUnique: targetPrisma.user.findUnique,
        userFindMany: targetPrisma.user.findMany,
        userCount: targetPrisma.user.count,
        userCreate: targetPrisma.user.create,
        userUpdate: targetPrisma.user.update,
        deptFindMany: targetPrisma.department.findMany,
        deptFindUnique: targetPrisma.department.findUnique,
        deptFindFirst: targetPrisma.department.findFirst,
        deptCreate: targetPrisma.department.create,
        deptUpdate: targetPrisma.department.update,
        deptDelete: targetPrisma.department.delete,
        desigFindMany: targetPrisma.designation.findMany,
        desigFindUnique: targetPrisma.designation.findUnique,
        desigFindFirst: targetPrisma.designation.findFirst,
        desigCreate: targetPrisma.designation.create,
        desigDelete: targetPrisma.designation.delete,
        desigCount: targetPrisma.designation.count,
        invCount: targetPrisma.invitation.count,
        roleDefFindUnique: targetPrisma.roleDefinition.findUnique,
        roleDefFindFirst: targetPrisma.roleDefinition.findFirst,
        roleDefFindMany: targetPrisma.roleDefinition.findMany,
        sessionFindUnique: targetPrisma.userSession.findUnique,
        sessionFindMany: targetPrisma.userSession.findMany,
        sessionUpdateMany: targetPrisma.userSession.updateMany,
        attFindMany: targetPrisma.attendanceLog.findMany,
        attCount: targetPrisma.attendanceLog.count,
        viewLogCreate: targetPrisma.attendanceViewLog.create,
        viewLogCount: targetPrisma.attendanceViewLog.count,
        leaveFindMany: targetPrisma.leaveRequest.findMany,
        leaveFindUnique: targetPrisma.leaveRequest.findUnique,
        leaveCount: targetPrisma.leaveRequest.count,
        leaveUpdate: targetPrisma.leaveRequest.update,
        projectFindMany: targetPrisma.project.findMany,
        milestoneFindMany: targetPrisma.projectMilestone.findMany,
        milestoneFindUnique: targetPrisma.projectMilestone.findUnique,
        milestoneUpdate: targetPrisma.projectMilestone.update,
        paymentFindMany: targetPrisma.payment.findMany,
        taskCount: targetPrisma.task.count,
        taskFindMany: targetPrisma.task.findMany,
        settingFindUnique: targetPrisma.systemSetting.findUnique,
        auditCreate: targetPrisma.auditLog.create,
      };

      targetPrisma.$transaction = async (fn) => (typeof fn === 'function' ? fn(targetPrisma) : Promise.all(fn));
      targetPrisma.user.findUnique = async ({ where }) => {
        if (where.id !== undefined) return withUserRelations(users.get(where.id) || null);
        if (where.email) {
          for (const u of users.values()) if (u.email === where.email) return withUserRelations(u);
        }
        return null;
      };
      targetPrisma.user.findMany = async ({ where } = {}) => {
        let rows = Array.from(users.values());
        if (where?.department) rows = rows.filter((u) => u.department === where.department);
        if (where?.jobTitle) rows = rows.filter((u) => u.jobTitle === where.jobTitle);
        if (where?.employmentStatus === 'exited') rows = rows.filter((u) => u.employmentStatus === 'exited');
        if (where?.employmentStatus?.not) rows = rows.filter((u) => u.employmentStatus !== where.employmentStatus.not);
        return rows.map(withUserRelations);
      };
      targetPrisma.user.count = async ({ where } = {}) => {
        if (where?.OR) {
          return Array.from(users.values()).filter((u) =>
            where.OR.some((c) => c.departmentId !== undefined && u.departmentId === c.departmentId)
          ).length;
        }
        const list = await targetPrisma.user.findMany({ where });
        return list.length;
      };
      targetPrisma.user.create = async ({ data }) => {
        const u = { id: nextUserId++, presentDays: 0, paidLeaves: 0, holidays: 0, halfDays: 0, employmentStatus: 'active', joiningDate: new Date(), ...data };
        users.set(u.id, u);
        return withUserRelations(u);
      };
      targetPrisma.user.update = async ({ where, data }) => {
        const u = users.get(where.id);
        if (!u) return null;
        Object.entries(data).forEach(([k, v]) => {
          if (v && typeof v === 'object' && v.increment !== undefined) u[k] = (u[k] || 0) + v.increment;
          else u[k] = v;
        });
        return withUserRelations(u);
      };

      targetPrisma.department.findMany = async () =>
        Array.from(departments.values()).map((d) => ({
          ...d,
          head: d.headId ? { id: d.headId, fullName: users.get(d.headId)?.fullName || 'Admin' } : null,
          _count: {
            users: Array.from(users.values()).filter((u) => u.departmentId === d.id).length,
            designations: Array.from(designations.values()).filter((ds) => ds.departmentId === d.id).length,
          },
        }));
      targetPrisma.department.findUnique = async ({ where }) => {
        if (where.id !== undefined) return departments.get(where.id) || null;
        for (const d of departments.values()) {
          if (where.code && d.code === where.code) return d;
          if (where.name && d.name === where.name) return d;
        }
        return null;
      };
      targetPrisma.department.findFirst = async ({ where } = {}) => {
        for (const d of departments.values()) {
          if (where?.name?.equals && d.name.toLowerCase() === String(where.name.equals).toLowerCase()) return d;
          if (where?.code && d.code === where.code) return d;
          if (where?.OR) {
            for (const c of where.OR) {
              if (c.code && d.code === c.code) return d;
              if (c.name?.equals && d.name.toLowerCase() === String(c.name.equals).toLowerCase()) return d;
            }
          }
        }
        return null;
      };
      targetPrisma.department.create = async ({ data }) => {
        const d = { id: nextDeptId++, createdAt: new Date(), updatedAt: new Date(), status: 'Active', budget: 0, description: '', ...data };
        departments.set(d.id, d);
        return { ...d, head: null, _count: { users: 0, designations: 0 } };
      };
      targetPrisma.department.update = async ({ where, data }) => {
        const d = departments.get(where.id);
        if (!d) return null;
        Object.assign(d, data, { updatedAt: new Date() });
        return { ...d, head: null, _count: { users: 0, designations: 0 } };
      };
      targetPrisma.department.delete = async ({ where }) => departments.delete(where.id);

      targetPrisma.designation.findMany = async () =>
        Array.from(designations.values()).map((ds) => ({
          ...ds,
          department: departments.get(ds.departmentId) || null,
          _count: { users: Array.from(users.values()).filter((u) => u.designationId === ds.id).length },
        }));
      targetPrisma.designation.findUnique = async ({ where }) => designations.get(where.id) || null;
      targetPrisma.designation.findFirst = async ({ where } = {}) => {
        for (const ds of designations.values()) {
          if (where?.departmentId && ds.departmentId !== where.departmentId) continue;
          if (where?.name?.equals && ds.name.toLowerCase() === String(where.name.equals).toLowerCase()) return ds;
        }
        return null;
      };
      targetPrisma.designation.create = async ({ data }) => {
        const ds = { id: nextDesigId++, createdAt: new Date(), updatedAt: new Date(), status: 'Active', ...data };
        designations.set(ds.id, ds);
        return { ...ds, department: departments.get(ds.departmentId) || null, _count: { users: 0 } };
      };
      targetPrisma.designation.delete = async ({ where }) => designations.delete(where.id);
      targetPrisma.designation.count = async ({ where } = {}) =>
        Array.from(designations.values()).filter((ds) => !where?.departmentId || ds.departmentId === where.departmentId).length;
      targetPrisma.invitation.count = async () => 0;

      targetPrisma.roleDefinition.findUnique = async ({ where }) => roleDefs.get(where.id) || null;
      targetPrisma.roleDefinition.findFirst = async ({ where } = {}) => {
        for (const r of roleDefs.values()) {
          if (where?.systemRole && r.systemRole === where.systemRole) return r;
        }
        return null;
      };
      targetPrisma.roleDefinition.findMany = async () => Array.from(roleDefs.values()).map((r) => ({ ...r, _count: { users: 1 } }));

      targetPrisma.userSession.findUnique = async ({ where }) => {
        const s = sessions.get(where.sessionId);
        return s ? { ...s, user: users.get(s.userId) || null } : null;
      };
      targetPrisma.userSession.findMany = async ({ where } = {}) =>
        Array.from(sessions.values()).filter((s) => !where?.userId || s.userId === where.userId);
      targetPrisma.userSession.updateMany = async ({ where, data }) => {
        let count = 0;
        for (const s of sessions.values()) {
          if (where?.userId && s.userId !== where.userId) continue;
          if (where?.revokedAt === null && s.revokedAt !== null) continue;
          Object.assign(s, data);
          count += 1;
        }
        return { count };
      };

      targetPrisma.attendanceLog.findMany = async ({ where } = {}) =>
        attendanceLogs.filter((a) => !where?.userId || a.userId === where.userId);
      targetPrisma.attendanceLog.count = async () => attendanceLogs.length;
      targetPrisma.attendanceViewLog.create = async ({ data }) => {
        const row = { id: viewLogs.length + 1, viewedAt: new Date(), ...data };
        viewLogs.push(row);
        return row;
      };
      targetPrisma.attendanceViewLog.count = async () => viewLogs.length;

      targetPrisma.leaveRequest.findMany = async () =>
        leaveRequests.map((l) => ({ ...l, user: withUserRelations(users.get(l.userId)) }));
      targetPrisma.leaveRequest.findUnique = async ({ where }) => {
        const l = leaveRequests.find((r) => r.id === where.id);
        return l ? { ...l, user: withUserRelations(users.get(l.userId)) } : null;
      };
      targetPrisma.leaveRequest.count = async ({ where } = {}) =>
        leaveRequests.filter((l) => !where?.status || l.status === where.status).length;
      targetPrisma.leaveRequest.update = async ({ where, data }) => {
        const l = leaveRequests.find((r) => r.id === where.id);
        Object.assign(l, data, { updatedAt: new Date() });
        return { ...l, user: withUserRelations(users.get(l.userId)) };
      };

      targetPrisma.project.findMany = async () => projects;
      targetPrisma.projectMilestone.findMany = async () => projects[0].milestones;
      targetPrisma.projectMilestone.findUnique = async ({ where }) => projects[0].milestones.find((m) => m.id === where.id) || null;
      targetPrisma.projectMilestone.update = async ({ where, data }) => {
        const m = projects[0].milestones.find((x) => x.id === where.id);
        Object.assign(m, data);
        return m;
      };
      targetPrisma.payment.findMany = async () =>
        payments.map((p) => ({ ...p, user: withUserRelations(users.get(p.userId)) }));
      targetPrisma.task.count = async () => projects[0].tasks.length;
      targetPrisma.task.findMany = async () => projects[0].tasks;
      targetPrisma.systemSetting.findUnique = async () => null;
      targetPrisma.auditLog.create = async ({ data }) => {
        const row = { id: nextAuditId++, createdAt: new Date(), ...data };
        auditLogs.push(row);
        return row;
      };

      return () => {
        targetPrisma.$transaction = saved.transaction;
        targetPrisma.user.findUnique = saved.userFindUnique;
        targetPrisma.user.findMany = saved.userFindMany;
        targetPrisma.user.count = saved.userCount;
        targetPrisma.user.create = saved.userCreate;
        targetPrisma.user.update = saved.userUpdate;
        targetPrisma.department.findMany = saved.deptFindMany;
        targetPrisma.department.findUnique = saved.deptFindUnique;
        targetPrisma.department.findFirst = saved.deptFindFirst;
        targetPrisma.department.create = saved.deptCreate;
        targetPrisma.department.update = saved.deptUpdate;
        targetPrisma.department.delete = saved.deptDelete;
        targetPrisma.designation.findMany = saved.desigFindMany;
        targetPrisma.designation.findUnique = saved.desigFindUnique;
        targetPrisma.designation.findFirst = saved.desigFindFirst;
        targetPrisma.designation.create = saved.desigCreate;
        targetPrisma.designation.delete = saved.desigDelete;
        targetPrisma.designation.count = saved.desigCount;
        targetPrisma.invitation.count = saved.invCount;
        targetPrisma.roleDefinition.findUnique = saved.roleDefFindUnique;
        targetPrisma.roleDefinition.findFirst = saved.roleDefFindFirst;
        targetPrisma.roleDefinition.findMany = saved.roleDefFindMany;
        targetPrisma.userSession.findUnique = saved.sessionFindUnique;
        targetPrisma.userSession.findMany = saved.sessionFindMany;
        targetPrisma.userSession.updateMany = saved.sessionUpdateMany;
        targetPrisma.attendanceLog.findMany = saved.attFindMany;
        targetPrisma.attendanceLog.count = saved.attCount;
        targetPrisma.attendanceViewLog.create = saved.viewLogCreate;
        targetPrisma.attendanceViewLog.count = saved.viewLogCount;
        targetPrisma.leaveRequest.findMany = saved.leaveFindMany;
        targetPrisma.leaveRequest.findUnique = saved.leaveFindUnique;
        targetPrisma.leaveRequest.count = saved.leaveCount;
        targetPrisma.leaveRequest.update = saved.leaveUpdate;
        targetPrisma.project.findMany = saved.projectFindMany;
        targetPrisma.projectMilestone.findMany = saved.milestoneFindMany;
        targetPrisma.projectMilestone.findUnique = saved.milestoneFindUnique;
        targetPrisma.projectMilestone.update = saved.milestoneUpdate;
        targetPrisma.payment.findMany = saved.paymentFindMany;
        targetPrisma.task.count = saved.taskCount;
        targetPrisma.task.findMany = saved.taskFindMany;
        targetPrisma.systemSetting.findUnique = saved.settingFindUnique;
        targetPrisma.auditLog.create = saved.auditCreate;
      };
    },
  };
}

test('Core Admin modules: Employees, Departments, Designations, Sessions, Attendance View Logs, Leaves, Projects, Finance & Reports (mock-Prisma)', async () => {
  const ctx = createCoreMockContext();
  const restore = ctx.install(prisma);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/admin`;
  const adminToken = ctx.signToken(1, 'admin-sid');
  const empToken = ctx.signToken(2, 'emp-sid');

  const call = (urlPath, { method = 'GET', token = adminToken, body } = {}) =>
    fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  try {
    // 1. Employees list & safe projection (zero passwordHash leak)
    const empRes = await call('/employees');
    assert.equal(empRes.status, 200);
    const empData = await empRes.json();
    assert.equal(empData.employees.length, 2);
    assert.doesNotMatch(JSON.stringify(empData), /SHOULD_NEVER_LEAK/);

    // Duplicate email rejected
    const dupEmp = await call('/employees', {
      method: 'POST',
      body: { fullName: 'Dup User', email: 'arun@zyra.test', department: 'Engineering', designation: 'Developer', monthlySalary: 30000 },
    });
    assert.equal(dupEmp.status, 409);

    // Self-deactivation blocked
    const selfDeact = await call('/employees/1/status', {
      method: 'PATCH',
      body: { status: 'Inactive' },
    });
    assert.ok([400, 403, 409].includes(selfDeact.status), `Self deactivation must be blocked (got ${selfDeact.status})`);

    // Valid employee creation
    const newEmp = await call('/employees', {
      method: 'POST',
      body: { fullName: 'Maya Tester', email: 'maya@zyra.test', department: 'Engineering', designation: 'Developer', monthlySalary: 42000 },
    });
    assert.equal(newEmp.status, 201);

    // 2. Departments CRUD & duplicate prevention
    assert.equal((await call('/departments', { method: 'POST', body: { name: 'Engineering', code: 'DEP-099' } })).status, 409);
    const createdDept = await call('/departments', { method: 'POST', body: { name: 'Quality Assurance', code: 'DEP-003', budget: 250000 } });
    assert.equal(createdDept.status, 201);
    const deptId = (await createdDept.json()).department.id;
    assert.equal((await call(`/departments/${deptId}`, { method: 'DELETE' })).status, 200);
    // In-use department cannot be deleted
    assert.equal((await call('/departments/2', { method: 'DELETE' })).status, 409);

    // 3. Designations duplicate & unauthorized check
    assert.equal((await call('/designations', { token: empToken })).status, 403);
    assert.equal((await call('/designations', { method: 'POST', body: { name: 'Developer', departmentId: 2, level: 'Mid' } })).status, 409);

    // 4. Attendance history records mandatory AttendanceViewLog
    const viewCountBefore = ctx.viewLogs.length;
    const histRes = await call('/attendance/2/history');
    assert.equal(histRes.status, 200);
    assert.equal(ctx.viewLogs.length, viewCountBefore + 1);
    assert.equal(ctx.viewLogs[0].targetUserId, 2);

    // 5. Leave approval validation & workflow
    assert.equal((await call('/leaves/1', { method: 'PATCH', body: { status: 'InvalidStatus' } })).status, 400);
    assert.equal((await call('/leaves/1', { method: 'PATCH', body: { status: 'Approved', remark: 'Enjoy' } })).status, 200);

    // 6. Projects, Finance, Reports & User sessions
    assert.equal((await call('/projects')).status, 200);
    assert.equal((await call('/company-finance')).status, 200);
    assert.equal((await call('/payroll-summary')).status, 200);
    assert.equal((await call('/reports/overview')).status, 200);
    assert.equal((await call('/reports/departments')).status, 200);
    assert.equal((await call('/users/2/sessions')).status, 200);

    // Revoke all sessions for user 2
    const revRes = await call('/users/2/sessions/revoke-all', { method: 'POST' });
    assert.equal(revRes.status, 200);
    assert.ok(ctx.sessions.get('emp-sid').revokedAt !== null);
  } finally {
    server.close();
    restore();
  }
});
