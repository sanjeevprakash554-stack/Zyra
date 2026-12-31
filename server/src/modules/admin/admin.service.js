const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const { calculateGrossSalary, calculatePayableDays } = require('../../utils/payroll');
const { generateInviteToken, generatePasswordResetToken } = require('../../utils/token');
const { revokeSessionById, revokeAllUserSessions } = require('../../utils/session');
const { sendPasswordResetEmail } = require('../../utils/mailer');
const {
  VALID_AUDIT_SEVERITIES,
  classifyAuditSeverity,
  sanitizeAuditValue,
} = require('../../utils/audit');
const {
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  isValidPermissionKey,
  getSystemRoleRank,
  hasPermissionKey,
  permissionKey,
} = require('../../middleware/permission.middleware');

const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  organizationName: true,
  email: true,
  role: true,
  department: true,
  departmentId: true,
  jobTitle: true,
  designationId: true,
  customRoleId: true,
  customRole: {
    select: {
      id: true,
      code: true,
      name: true,
      systemRole: true,
      status: true,
    },
  },
  monthlySalary: true,
  joiningDate: true,
  leavingDate: true,
  resignationRequestedDate: true,
  employmentStatus: true,
  phone: true,
  employmentType: true,
  workLocation: true,
  managerName: true,
  dateOfBirth: true,
  gender: true,
  address: true,
  emergencyContact: true,
  avatarUrl: true,
  presentDays: true,
  paidLeaves: true,
  holidays: true,
  halfDays: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function formatEmployeeRecord(user) {
  const status =
    user.employmentStatus === 'exited'
      ? 'Inactive'
      : user.employmentStatus === 'on_leave'
        ? 'On Leave'
        : 'Active';

  return {
    id: user.id,
    employeeCode: `ZYR-${String(user.id).padStart(3, '0')}`,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    customRoleId: user.customRoleId ?? null,
    customRoleCode: user.customRole?.code || '',
    customRoleName: user.customRole?.name || '',
    department: user.department,
    departmentId: user.departmentId ?? null,
    designation: user.jobTitle,
    designationId: user.designationId ?? null,
    jobTitle: user.jobTitle,
    monthlySalary: user.monthlySalary,
    joiningDate: user.joiningDate ? new Date(user.joiningDate).toISOString().slice(0, 10) : '',
    leavingDate: user.leavingDate ? new Date(user.leavingDate).toISOString().slice(0, 10) : '',
    lastLoginAt: user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : null,
    employmentStatus: user.employmentStatus,
    status,
    employmentType: user.employmentType || 'Full-time',
    workLocation: user.workLocation || 'Office',
    managerName: user.managerName || '',
    dateOfBirth: user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(0, 10) : '',
    gender: user.gender || 'Prefer not to say',
    address: user.address || '',
    emergencyContact: user.emergencyContact || '',
    avatarUrl: user.avatarUrl || '',
  };
}

const VALID_EMPLOYMENT_TYPES = new Set(['Full-time', 'Part-time', 'Contract', 'Intern']);
const VALID_WORK_LOCATIONS = new Set(['Office', 'Hybrid', 'Remote']);
const VALID_GENDERS = new Set(['Male', 'Female', 'Non-binary', 'Prefer not to say']);

function validateEmployeeProfileFields(payload = {}, isCreate = false) {
  const out = {};
  if (payload.phone !== undefined) {
    const cleanPhone = String(payload.phone ?? '').trim();
    if (cleanPhone && !/^[+\d\s()-]{7,20}$/.test(cleanPhone)) {
      throw createHttpError(400, 'Enter a valid phone number.');
    }
    out.phone = cleanPhone || null;
  }
  if (payload.employmentType !== undefined) {
    const cleanType = String(payload.employmentType ?? '').trim();
    if (cleanType && !VALID_EMPLOYMENT_TYPES.has(cleanType)) {
      throw createHttpError(400, 'Invalid employment type.');
    }
    out.employmentType = cleanType || 'Full-time';
  } else if (isCreate) {
    out.employmentType = 'Full-time';
  }
  if (payload.workLocation !== undefined) {
    const cleanLoc = String(payload.workLocation ?? '').trim();
    if (cleanLoc && !VALID_WORK_LOCATIONS.has(cleanLoc)) {
      throw createHttpError(400, 'Invalid work location.');
    }
    out.workLocation = cleanLoc || 'Office';
  } else if (isCreate) {
    out.workLocation = 'Office';
  }
  if (payload.managerName !== undefined) {
    out.managerName = String(payload.managerName ?? '').trim().slice(0, 120) || null;
  }
  if (payload.dateOfBirth !== undefined) {
    if (payload.dateOfBirth === '' || payload.dateOfBirth === null) {
      out.dateOfBirth = null;
    } else {
      const dob = new Date(payload.dateOfBirth);
      if (Number.isNaN(dob.getTime())) {
        throw createHttpError(400, 'Date of birth is invalid.');
      }
      if (dob.getTime() > Date.now()) {
        throw createHttpError(400, 'Date of birth cannot be in the future.');
      }
      out.dateOfBirth = dob;
    }
  }
  if (payload.gender !== undefined) {
    const cleanGender = String(payload.gender ?? '').trim();
    if (cleanGender && !VALID_GENDERS.has(cleanGender)) {
      throw createHttpError(400, 'Invalid gender selection.');
    }
    out.gender = cleanGender || 'Prefer not to say';
  } else if (isCreate) {
    out.gender = 'Prefer not to say';
  }
  if (payload.address !== undefined) {
    out.address = String(payload.address ?? '').trim().slice(0, 300) || null;
  }
  if (payload.emergencyContact !== undefined) {
    out.emergencyContact = String(payload.emergencyContact ?? '').trim().slice(0, 160) || null;
  }
  if (payload.avatarUrl !== undefined) {
    const cleanUrl = String(payload.avatarUrl ?? '').trim();
    if (cleanUrl && !/^https?:\/\/.+|^data:image\/.+/.test(cleanUrl)) {
      throw createHttpError(400, 'Avatar URL must be a valid http(s) or image data URL.');
    }
    if (cleanUrl.length > 500000) {
      throw createHttpError(400, 'Avatar image URL is too large.');
    }
    out.avatarUrl = cleanUrl || null;
  }
  return out;
}

async function getAllProjects() {
  return prisma.project.findMany({
    include: { milestones: true, tasks: true },
    orderBy: { id: 'asc' },
  });
}

const VALID_MILESTONE_STATUSES = new Set(['NotDue', 'Invoiced', 'Paid', 'Overdue']);

async function updateMilestoneStatus(id, status) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid milestone ID');
  }
  if (!VALID_MILESTONE_STATUSES.has(status)) {
    throw createHttpError(
      400,
      'Milestone status must be one of: NotDue, Invoiced, Paid, Overdue'
    );
  }
  return prisma.projectMilestone.update({
    where: { id: numericId },
    data: { status },
  });
}

async function getCompanyFinanceSummary() {
  const milestones = await prisma.projectMilestone.findMany();
  const sum = (predicate) => milestones.filter(predicate).reduce((acc, m) => acc + m.amount, 0);
  return {
    contractValue: sum(() => true),
    received: sum((m) => m.status === 'Paid'),
    pending: sum((m) => m.status !== 'Paid'),
    overdue: sum((m) => m.status === 'Overdue'),
  };
}

async function getAttendanceViewLogs() {
  const rows = await prisma.attendanceViewLog.findMany({
    include: {
      viewer: { select: { fullName: true } },
      targetUser: { select: { fullName: true } },
    },
    orderBy: { viewedAt: 'desc' },
  });
  return rows.map((row) => ({
    ...row,
    resource: 'Attendance History',
  }));
}

async function listEmployees(query = {}) {
  const { search = '', department = '', designation = '', status = '' } = query;
  const where = {};

  if (department && department !== 'all') {
    where.department = department;
  }
  if (designation && designation !== 'all') {
    where.jobTitle = designation;
  }
  if (status === 'Inactive') {
    where.employmentStatus = 'exited';
  } else if (status === 'On Leave') {
    where.employmentStatus = 'on_leave';
  } else if (status === 'Active') {
    where.employmentStatus = { notIn: ['exited', 'on_leave'] };
  }

  const users = await prisma.user.findMany({
    where,
    select: SAFE_USER_SELECT,
    orderBy: { id: 'asc' },
  });

  let employees = users.map(formatEmployeeRecord);

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    employees = employees.filter((e) =>
      `${e.employeeCode} ${e.fullName} ${e.email} ${e.department} ${e.designation}`
        .toLowerCase()
        .includes(q)
    );
  }

  return employees;
}

async function getEmployeeById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid employee ID');
  }

  const user = await prisma.user.findUnique({
    where: { id: numericId },
    select: SAFE_USER_SELECT,
  });
  if (!user) {
    throw createHttpError(404, 'Employee not found');
  }
  return formatEmployeeRecord(user);
}

async function createEmployee(payload = {}, callerAuth = null) {
  const fullName = String(payload.fullName || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const department = String(payload.department || '').trim();
  const designation = String(payload.designation || payload.jobTitle || '').trim();
  const requestedRole = ['user', 'hr', 'admin'].includes(payload.role) ? payload.role : 'user';
  const monthlySalary = Number(payload.monthlySalary) || 0;
  const joiningDate = payload.joiningDate ? new Date(payload.joiningDate) : new Date();
  if (Number.isNaN(joiningDate.getTime())) {
    throw createHttpError(400, 'Joining date is invalid');
  }

  if (!fullName || fullName.length < 2) {
    throw createHttpError(400, 'Full name is required');
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createHttpError(400, 'A valid email address is required');
  }
  if (!department) {
    throw createHttpError(400, 'Department is required');
  }
  if (!designation) {
    throw createHttpError(400, 'Designation is required');
  }
  if (monthlySalary < 0 || Number.isNaN(monthlySalary)) {
    throw createHttpError(400, 'Monthly salary must be a non-negative number');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw createHttpError(409, `An employee with email "${email}" already exists`);
  }

  const roleLink = await resolveUserRoleAssignment({
    customRoleId: payload.customRoleId,
    requestedSystemRole: requestedRole,
    callerAuth,
    isNewAssignment: true,
  });

  const tempPassword = payload.password || crypto.randomBytes(12).toString('hex');
  const passwordHash = await bcrypt.hash(tempPassword, 10);
  const employmentStatus =
    payload.status === 'Inactive'
      ? 'exited'
      : payload.status === 'On Leave'
        ? 'on_leave'
        : 'active';
  const profileFields = validateEmployeeProfileFields(payload, true);

  const orgLinks = await resolveOrgLinks({
    department,
    departmentId: payload.departmentId,
    designation,
    designationId: payload.designationId,
    isNewAssignment: true,
  });

  const created = await prisma.user.create({
    data: {
      fullName,
      email,
      passwordHash,
      role: roleLink.role,
      customRoleId: roleLink.customRoleId,
      department: orgLinks.department,
      departmentId: orgLinks.departmentId,
      jobTitle: orgLinks.jobTitle,
      designationId: orgLinks.designationId,
      monthlySalary,
      joiningDate,
      leavingDate: employmentStatus === 'exited' ? new Date() : null,
      employmentStatus,
      ...profileFields,
    },
    select: SAFE_USER_SELECT,
  });

  return formatEmployeeRecord(created);
}

async function updateEmployee(id, payload = {}, requestingUserId = null, callerAuth = null) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid employee ID');
  }

  const existing = await prisma.user.findUnique({ where: { id: numericId } });
  if (!existing) {
    throw createHttpError(404, 'Employee not found');
  }

  const roleChangeRequested =
    (payload.customRoleId !== undefined &&
      (payload.customRoleId === null || payload.customRoleId === ''
        ? existing.customRoleId !== null
        : Number(payload.customRoleId) !== existing.customRoleId)) ||
    (payload.role !== undefined && payload.role !== existing.role);

  let resolvedRole = { role: existing.role, customRoleId: existing.customRoleId ?? null };
  if (roleChangeRequested) {
    if (callerAuth && !hasPermissionKey(callerAuth, permissionKey('User Management', 'Manage Access'))) {
      throw createHttpError(403, 'Forbidden: missing "User Management" (Manage Access) permission to change roles');
    }
    resolvedRole = await resolveUserRoleAssignment({
      customRoleId: payload.customRoleId,
      requestedSystemRole: payload.role !== undefined ? payload.role : existing.role,
      existingCustomRoleId: existing.customRoleId ?? null,
      callerAuth,
      isNewAssignment: false,
    });
  }

  const nextRole = resolvedRole.role;
  const nextIsInactive = payload.status === 'Inactive';
  const isSelf = requestingUserId !== null && requestingUserId === numericId;

  if (isSelf && nextIsInactive) {
    throw createHttpError(400, 'You cannot deactivate your own active Admin account');
  }
  if (isSelf && nextRole !== 'admin') {
    throw createHttpError(400, 'You cannot remove Admin access from your own account');
  }
  if (
    existing.role === 'admin' &&
    existing.employmentStatus !== 'exited' &&
    (nextIsInactive || nextRole !== 'admin')
  ) {
    const activeAdmins = await prisma.user.count({
      where: { role: 'admin', employmentStatus: { not: 'exited' } },
    });
    if (activeAdmins <= 1) {
      throw createHttpError(400, 'Cannot deactivate or demote the last active Admin');
    }
  }

  const data = {};
  if (payload.fullName !== undefined) {
    const cleanName = String(payload.fullName).trim();
    if (cleanName.length < 2) throw createHttpError(400, 'Full name is too short');
    data.fullName = cleanName;
  }
  if (payload.email !== undefined) {
    const cleanEmail = String(payload.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw createHttpError(400, 'Enter a valid email address');
    }
    if (cleanEmail !== existing.email) {
      const duplicate = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (duplicate) {
        throw createHttpError(409, `Email "${cleanEmail}" is already registered`);
      }
      data.email = cleanEmail;
    }
  }
  if (
    payload.department !== undefined ||
    payload.departmentId !== undefined ||
    payload.designation !== undefined ||
    payload.designationId !== undefined ||
    payload.jobTitle !== undefined
  ) {
    const nextDeptName =
      payload.department !== undefined ? String(payload.department).trim() : existing.department;
    const nextDesigName =
      payload.designation !== undefined || payload.jobTitle !== undefined
        ? String(payload.designation ?? payload.jobTitle).trim()
        : existing.jobTitle;
    const orgLinks = await resolveOrgLinks({
      department: nextDeptName,
      departmentId: payload.departmentId,
      designation: nextDesigName,
      designationId: payload.designationId,
      existingDepartmentId: existing.departmentId ?? null,
      existingDesignationId: existing.designationId ?? null,
      isNewAssignment: false,
    });
    if (payload.department !== undefined || payload.departmentId !== undefined) {
      data.department = orgLinks.department;
      data.departmentId = orgLinks.departmentId;
    }
    if (
      payload.designation !== undefined ||
      payload.designationId !== undefined ||
      payload.jobTitle !== undefined
    ) {
      data.jobTitle = orgLinks.jobTitle;
      data.designationId = orgLinks.designationId;
    }
  }
  if (roleChangeRequested) {
    data.role = resolvedRole.role;
    data.customRoleId = resolvedRole.customRoleId;
  }
  if (payload.monthlySalary !== undefined) {
    const salary = Number(payload.monthlySalary);
    if (Number.isNaN(salary) || salary < 0) {
      throw createHttpError(400, 'Monthly salary must be a non-negative number');
    }
    data.monthlySalary = salary;
  }
  if (payload.joiningDate) {
    const parsedDate = new Date(payload.joiningDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw createHttpError(400, 'Joining date is invalid');
    }
    data.joiningDate = parsedDate;
  }
  if (payload.status === 'Inactive') {
    data.employmentStatus = 'exited';
    data.leavingDate = existing.leavingDate || new Date();
  } else if (payload.status === 'On Leave') {
    data.employmentStatus = 'on_leave';
    data.leavingDate = null;
  } else if (payload.status === 'Active') {
    data.employmentStatus = 'active';
    data.leavingDate = null;
  }

  Object.assign(data, validateEmployeeProfileFields(payload, false));

  const updated = await prisma.user.update({
    where: { id: numericId },
    data,
    select: SAFE_USER_SELECT,
  });

  if (data.employmentStatus === 'exited') {
    await revokeAllUserSessions(numericId, requestingUserId);
  }

  return formatEmployeeRecord(updated);
}

async function updateEmployeeStatus(id, status, requestingUserId) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid employee ID');
  }

  if (!['Active', 'On Leave', 'Inactive'].includes(status)) {
    throw createHttpError(400, 'Status must be Active, On Leave, or Inactive');
  }

  const existing = await prisma.user.findUnique({ where: { id: numericId } });
  if (!existing) {
    throw createHttpError(404, 'Employee not found');
  }

  if (status === 'Inactive') {
    if (requestingUserId === numericId) {
      throw createHttpError(400, 'You cannot deactivate your own active Admin account');
    }
    if (existing.role === 'admin' && existing.employmentStatus !== 'exited') {
      const activeAdmins = await prisma.user.count({
        where: { role: 'admin', employmentStatus: { not: 'exited' } },
      });
      if (activeAdmins <= 1) {
        throw createHttpError(400, 'Cannot deactivate the last active Admin');
      }
    }
  }

  const updated = await prisma.user.update({
    where: { id: numericId },
    data:
      status === 'Inactive'
        ? { employmentStatus: 'exited', leavingDate: new Date() }
        : status === 'On Leave'
          ? { employmentStatus: 'on_leave', leavingDate: null }
          : { employmentStatus: 'active', leavingDate: null },
    select: SAFE_USER_SELECT,
  });

  if (status === 'Inactive') {
    await revokeAllUserSessions(numericId, requestingUserId);
  }

  return formatEmployeeRecord(updated);
}

async function removeEmployee(id, requestingUserId, hard = false) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid employee ID');
  }

  const existing = await prisma.user.findUnique({ where: { id: numericId } });
  if (!existing) {
    throw createHttpError(404, 'Employee not found');
  }

  if (requestingUserId === numericId) {
    throw createHttpError(400, 'You cannot remove your own active Admin account');
  }

  if (existing.role === 'admin' && existing.employmentStatus !== 'exited') {
    const activeAdmins = await prisma.user.count({
      where: { role: 'admin', employmentStatus: { not: 'exited' } },
    });
    if (activeAdmins <= 1) {
      throw createHttpError(400, 'Cannot remove the last active Admin');
    }
  }

  if (hard) {
    try {
      await prisma.user.delete({ where: { id: numericId } });
      return { deleted: true, id: numericId };
    } catch (err) {
      if (err && err.code === 'P2003') {
        throw createHttpError(
          409,
          'Cannot permanently delete an employee with linked tasks or invitations. Deactivate instead.'
        );
      }
      throw err;
    }
  }

  const updated = await prisma.user.update({
    where: { id: numericId },
    data: { employmentStatus: 'exited', leavingDate: new Date() },
    select: SAFE_USER_SELECT,
  });
  await revokeAllUserSessions(numericId, requestingUserId);
  return { deactivated: true, employee: formatEmployeeRecord(updated) };
}

async function getDashboardSummary() {
  const [users, milestones, tasks, leaves, payments, invitations, viewLogsCount] =
    await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          department: true,
          employmentStatus: true,
          monthlySalary: true,
          presentDays: true,
          paidLeaves: true,
          holidays: true,
          halfDays: true,
        },
      }),
      prisma.projectMilestone.findMany({ select: { amount: true, status: true } }),
      prisma.task.findMany({ select: { status: true } }),
      prisma.leaveRequest.findMany({ select: { status: true } }),
      prisma.payment.findMany({ select: { amount: true, status: true } }),
      prisma.invitation.findMany({ select: { status: true } }),
      prisma.attendanceViewLog.count(),
    ]);

  const totalEmployees = users.length;
  const presentToday = users.filter((u) => u.employmentStatus === 'active').length;
  const onLeaveToday = leaves.filter((l) => l.status === 'Approved').length;
  const invitedCount = invitations.filter((i) => i.status === 'Pending').length;

  const contractValue = milestones.reduce((acc, m) => acc + m.amount, 0);
  const receivedAmount = milestones
    .filter((m) => m.status === 'Paid')
    .reduce((acc, m) => acc + m.amount, 0);
  const overdueAmount = milestones
    .filter((m) => m.status === 'Overdue')
    .reduce((acc, m) => acc + m.amount, 0);
  const pendingAmount = contractValue - receivedAmount;
  const collectionPct = contractValue ? Math.round((receivedAmount / contractValue) * 100) : 0;

  const pendingLeavesCount = leaves.filter((l) => l.status === 'Pending').length;
  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const paidPayments = payments.filter((p) => p.status === 'Paid');

  const payrollEstimate = users.reduce(
    (acc, u) => acc + calculateGrossSalary(u.monthlySalary, u),
    0
  );
  const totalPayments = payments.reduce((acc, p) => acc + p.amount, 0);
  const paidPaymentsTotal = paidPayments.reduce((acc, p) => acc + p.amount, 0);
  const pendingPaymentsTotal = pendingPayments.reduce((acc, p) => acc + p.amount, 0);

  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'InProgress').length;
  const taskCompletionPct = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const deptCounts = users.reduce((acc, u) => {
    const dept = u.department || 'Unassigned';
    acc[dept] = (acc[dept] || 0) + 1;
    return acc;
  }, {});

  const departmentBreakdown = Object.entries(deptCounts)
    .map(([name, count]) => ({
      name,
      count,
      share: totalEmployees ? Math.round((count / totalEmployees) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    summary: {
      totalEmployees,
      presentToday,
      onLeaveToday,
      invitedCount,
      pendingInvites: invitedCount,
      contractValue,
      receivedAmount,
      pendingAmount,
      overdueAmount,
      collectionPct,
      pendingLeavesCount,
      pendingPaymentsCount: pendingPayments.length,
      pendingApprovalsTotal: pendingLeavesCount + pendingPayments.length,
      payrollEstimate: Math.round(payrollEstimate * 100) / 100,
      totalPayments,
      paidPaymentsTotal,
      pendingPaymentsTotal,
      tasksTotal: tasks.length,
      inProgressTasks,
      completedTasks,
      taskCompletionPct,
      viewLogsCount,
      departmentBreakdown,
    },
  };
}

async function getAttendanceMonitoring(query = {}) {
  const { search = '', department = '', status = '', month, year } = query;
  const now = new Date();
  const targetYear = Number(year) || now.getFullYear();
  const targetMonth = Number(month) || now.getMonth() + 1;
  const monthStart = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
  const monthEnd = new Date(Date.UTC(targetYear, targetMonth, 1));

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [users, todayLogs, monthLogs] = await Promise.all([
    prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: { id: 'asc' },
    }),
    prisma.attendanceLog.findMany({
      where: { workDate: todayStart },
    }),
    prisma.attendanceLog.findMany({
      where: { workDate: { gte: monthStart, lt: monthEnd } },
      select: { userId: true, status: true },
    }),
  ]);

  const todayByUser = new Map(todayLogs.map((log) => [log.userId, log]));
  const workingDays = ENV.WORKING_DAYS_PER_MONTH || 26;

  let records = users.map((user) => {
    const todayLog = todayByUser.get(user.id);
    const payableDays = calculatePayableDays(user);
    const rate = workingDays ? Math.min(100, Math.round((payableDays / workingDays) * 100)) : 0;

    let todayStatus = 'Absent';
    if (todayLog?.status) {
      todayStatus = todayLog.status;
    } else if (user.employmentStatus === 'exited') {
      todayStatus = 'Absent';
    } else if (todayLog?.checkInAt) {
      todayStatus = 'Present';
    }

    const userMonthLogCount = monthLogs.filter((l) => l.userId === user.id).length;

    return {
      id: user.id,
      employeeCode: `ZYR-${String(user.id).padStart(3, '0')}`,
      fullName: user.fullName,
      n: user.fullName,
      email: user.email,
      avatarUrl: '',
      department: user.department,
      designation: user.jobTitle,
      employmentStatus: user.employmentStatus === 'exited' ? 'Inactive' : 'Active',
      j: user.joiningDate ? new Date(user.joiningDate).toISOString().slice(0, 10) : '',
      checkIn: todayLog?.checkInAt
        ? new Date(todayLog.checkInAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '—',
      checkOut: todayLog?.checkOutAt
        ? new Date(todayLog.checkOutAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '—',
      isLate: todayStatus === 'Late',
      todayStatus,
      p: user.presentDays,
      l: user.paidLeaves,
      h: user.holidays,
      half: user.halfDays,
      payableDays,
      rate,
      loggedDaysInMonth: userMonthLogCount,
    };
  });

  if (department && department !== 'all') {
    records = records.filter((r) => r.department === department);
  }
  if (status && status !== 'all') {
    records = records.filter((r) => r.todayStatus === status);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    records = records.filter((r) =>
      `${r.employeeCode} ${r.fullName} ${r.email} ${r.department} ${r.designation} ${r.todayStatus}`
        .toLowerCase()
        .includes(q)
    );
  }

  return {
    records,
    meta: {
      month: targetMonth,
      year: targetYear,
      workingDays,
      total: records.length,
    },
  };
}

async function getEmployeeAttendanceHistory(targetUserId, viewerUserId, query = {}) {
  const numericTargetId = Number(targetUserId);
  if (!Number.isInteger(numericTargetId) || numericTargetId <= 0) {
    throw createHttpError(400, 'Invalid employee ID');
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: numericTargetId },
    select: { id: true, fullName: true },
  });
  if (!targetUser) {
    throw createHttpError(404, 'Employee not found');
  }

  const now = new Date();
  const targetYear = Number(query.year) || now.getFullYear();
  const targetMonth = Number(query.month) || now.getMonth() + 1;
  const monthStart = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
  const monthEnd = new Date(Date.UTC(targetYear, targetMonth, 1));

  const [logs] = await Promise.all([
    prisma.attendanceLog.findMany({
      where: {
        userId: numericTargetId,
        workDate: { gte: monthStart, lt: monthEnd },
      },
      orderBy: { workDate: 'asc' },
    }),
    prisma.attendanceViewLog.create({
      data: {
        viewerId: viewerUserId,
        viewerRole: 'Admin',
        targetUserId: numericTargetId,
      },
    }),
  ]);

  return {
    employee: targetUser,
    month: targetMonth,
    year: targetYear,
    logs,
  };
}

function estimateLeaveDaysServer(datesText = '') {
  const s = String(datesText || '').trim();
  if (!s) return 1;
  if (/–|-| to /i.test(s)) {
    const nums = s.match(/\b(\d{1,2})\b/g);
    if (nums && nums.length >= 2) {
      const diff = Math.abs(Number(nums[1]) - Number(nums[0])) + 1;
      if (diff >= 1 && diff <= 31) return diff;
    }
    return 2;
  }
  return 1;
}

const DEFAULT_ANNUAL_QUOTA = 26;

const VALID_LEAVE_STATUSES = new Set(['Pending', 'Approved', 'Rejected', 'Cancelled']);
const VALID_LEAVE_TYPES = new Set(['Casual', 'Medical', 'Annual', 'Personal', 'Unpaid', 'Other']);

function formatLeaveRow(row) {
  const days =
    row.days !== null && row.days !== undefined
      ? Number(row.days)
      : estimateLeaveDaysServer(row.dates);
  return {
    id: row.id,
    employeeId: row.userId,
    employeeCode: `ZYR-${String(row.userId).padStart(3, '0')}`,
    name: row.user?.fullName || 'Unknown',
    employeeName: row.user?.fullName || 'Unknown',
    department: row.user?.department || 'Unassigned',
    designation: row.user?.jobTitle || '—',
    avatarUrl: row.user?.avatarUrl || '',
    dates: row.dates,
    startDate: row.startDate ? new Date(row.startDate).toISOString().slice(0, 10) : '',
    endDate: row.endDate ? new Date(row.endDate).toISOString().slice(0, 10) : '',
    reason: row.reason,
    leaveType: row.leaveType || 'Personal',
    days,
    appliedAt: row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : '',
    status: row.status,
    reviewedBy: row.reviewedBy || '',
    reviewedById: row.reviewedById ?? null,
    reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString().slice(0, 10) : '',
    remark: row.remark || row.rejectionReason || '',
    rejectionReason: row.rejectionReason || '',
    cancelledAt: row.cancelledAt ? new Date(row.cancelledAt).toISOString().slice(0, 10) : '',
    cancellationReason: row.cancellationReason || '',
    balanceDeducted: Boolean(row.balanceDeducted),
  };
}

function parseLeaveDateRange(startRaw, endRaw) {
  if (!startRaw && !endRaw) return { startDate: null, endDate: null, computedDays: null };
  if (!startRaw || !endRaw) {
    throw createHttpError(400, 'Both leave start date and end date are required.');
  }
  const s = new Date(startRaw);
  const e = new Date(endRaw);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    throw createHttpError(400, 'Leave start and end dates must be valid.');
  }
  const sKey = s.toISOString().slice(0, 10);
  const eKey = e.toISOString().slice(0, 10);
  if (eKey < sKey) {
    throw createHttpError(400, 'Leave end date cannot be earlier than start date.');
  }
  const diffDays = Math.round((new Date(eKey).getTime() - new Date(sKey).getTime()) / 86400000) + 1;
  return { startDate: s, endDate: e, computedDays: diffDays };
}

async function listAdminLeaves(query = {}) {
  const { search = '', status = '', department = '' } = query;
  const where = {};

  if (status && status !== 'all' && VALID_LEAVE_STATUSES.has(status)) {
    where.status = status;
  }

  const rows = await prisma.leaveRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          department: true,
          jobTitle: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let leaves = rows.map(formatLeaveRow);

  if (department && department !== 'all') {
    leaves = leaves.filter((l) => l.department === department);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    leaves = leaves.filter((l) =>
      `${l.employeeCode} ${l.employeeName} ${l.department} ${l.leaveType} ${l.reason} ${l.dates} ${l.status}`
        .toLowerCase()
        .includes(q)
    );
  }

  return leaves;
}

async function reviewAdminLeave(leaveId, status, reviewerName, remark = '', reviewerUserId = null) {
  const numericId = Number(leaveId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid leave request ID');
  }
  if (!['Approved', 'Rejected', 'Cancelled'].includes(status)) {
    throw createHttpError(400, 'Status must be Approved, Rejected, or Cancelled');
  }
  const cleanRemark = String(remark || '').trim().slice(0, 500);
  if (status === 'Rejected' && !cleanRemark) {
    throw createHttpError(400, 'A remark is required when rejecting a leave request');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.leaveRequest.findUnique({
      where: { id: numericId },
      include: {
        user: {
          select: { id: true, fullName: true, department: true, jobTitle: true, avatarUrl: true, paidLeaves: true },
        },
      },
    });
    if (!existing) {
      throw createHttpError(404, 'Leave request not found');
    }

    if (status === 'Cancelled') {
      if (!['Pending', 'Approved'].includes(existing.status)) {
        throw createHttpError(409, `Cannot cancel a leave request that is already ${existing.status.toLowerCase()}.`);
      }
      const cancelledDays =
        existing.days !== null && existing.days !== undefined
          ? Number(existing.days)
          : estimateLeaveDaysServer(existing.dates);
      const updated = await tx.leaveRequest.update({
        where: { id: numericId },
        data: {
          status: 'Cancelled',
          cancelledAt: new Date(),
          cancellationReason: cleanRemark || 'Cancelled by Admin',
          balanceDeducted: false,
        },
        include: {
          user: { select: { id: true, fullName: true, department: true, jobTitle: true, avatarUrl: true } },
        },
      });
      if (existing.status === 'Approved' && existing.balanceDeducted && existing.leaveType !== 'Unpaid') {
        const nextPaidLeaves = Math.max(0, Number(existing.user?.paidLeaves || 0) - Math.max(1, Math.round(cancelledDays)));
        await tx.user.update({
          where: { id: existing.userId },
          data: { paidLeaves: nextPaidLeaves },
        });
      }
      return formatLeaveRow(updated);
    }

    if (existing.status !== 'Pending') {
      throw createHttpError(
        409,
        `Leave request was already ${existing.status.toLowerCase()}${existing.reviewedBy ? ` by ${existing.reviewedBy}` : ''}.`
      );
    }

    const leaveDays =
      existing.days !== null && existing.days !== undefined
        ? Number(existing.days)
        : estimateLeaveDaysServer(existing.dates);
    const shouldDeduct = status === 'Approved' && existing.leaveType !== 'Unpaid';

    const updated = await tx.leaveRequest.update({
      where: { id: numericId },
      data: {
        status,
        reviewedBy: reviewerName || 'Admin',
        reviewedById: reviewerUserId ? Number(reviewerUserId) : null,
        reviewedAt: new Date(),
        days: leaveDays,
        remark: cleanRemark || null,
        rejectionReason: status === 'Rejected' ? cleanRemark : null,
        balanceDeducted: shouldDeduct,
      },
      include: {
        user: { select: { id: true, fullName: true, department: true, jobTitle: true, avatarUrl: true } },
      },
    });

    if (shouldDeduct) {
      await tx.user.update({
        where: { id: existing.userId },
        data: { paidLeaves: { increment: Math.max(1, Math.round(leaveDays)) } },
      });
    }

    return formatLeaveRow(updated);
  });
}

async function updateAdminLeaveDetails(leaveId, payload = {}) {
  const numericId = Number(leaveId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid leave request ID');
  }
  const existing = await prisma.leaveRequest.findUnique({
    where: { id: numericId },
    include: { user: { select: { id: true, fullName: true, department: true, jobTitle: true, avatarUrl: true } } },
  });
  if (!existing) throw createHttpError(404, 'Leave request not found');
  if (existing.status !== 'Pending') {
    throw createHttpError(409, 'Only Pending leave requests can have their details updated.');
  }

  const nextLeaveType =
    payload.leaveType !== undefined ? String(payload.leaveType).trim() : existing.leaveType;
  if (!VALID_LEAVE_TYPES.has(nextLeaveType)) {
    throw createHttpError(400, 'Invalid leave type.');
  }

  const range =
    payload.startDate !== undefined || payload.endDate !== undefined
      ? parseLeaveDateRange(
          payload.startDate ?? existing.startDate,
          payload.endDate ?? existing.endDate
        )
      : { startDate: existing.startDate, endDate: existing.endDate, computedDays: existing.days };

  const nextDays =
    payload.days !== undefined
      ? Number(payload.days)
      : range.computedDays ?? existing.days ?? estimateLeaveDaysServer(existing.dates);
  if (Number.isNaN(nextDays) || nextDays <= 0 || nextDays > 365) {
    throw createHttpError(400, 'Leave days must be between 0.5 and 365.');
  }

  const updated = await prisma.leaveRequest.update({
    where: { id: numericId },
    data: {
      leaveType: nextLeaveType,
      startDate: range.startDate,
      endDate: range.endDate,
      days: nextDays,
      dates:
        payload.dates !== undefined && String(payload.dates).trim()
          ? String(payload.dates).trim()
          : existing.dates,
      reason:
        payload.reason !== undefined
          ? String(payload.reason).trim().slice(0, 500) || '—'
          : existing.reason,
      remark:
        payload.remark !== undefined ? String(payload.remark).trim().slice(0, 500) || null : existing.remark,
    },
    include: { user: { select: { id: true, fullName: true, department: true, jobTitle: true, avatarUrl: true } } },
  });

  return { before: formatLeaveRow(existing), leave: formatLeaveRow(updated) };
}

async function getAdminLeaveBalances() {
  const [users, leaves, settings] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        department: true,
        jobTitle: true,
        avatarUrl: true,
        paidLeaves: true,
      },
      orderBy: { id: 'asc' },
    }),
    prisma.leaveRequest.findMany({
      select: { userId: true, dates: true, days: true, status: true, balanceDeducted: true },
    }),
    prisma.systemSetting ? prisma.systemSetting.findUnique({ where: { key: 'default' } }) : null,
  ]);

  const quota = settings
    ? Number(settings.casualLeaveQuota || 0) +
      Number(settings.medicalLeaveQuota || 0) +
      Number(settings.annualLeaveQuota || 0) || DEFAULT_ANNUAL_QUOTA
    : DEFAULT_ANNUAL_QUOTA;

  return users.map((u) => {
    const userLeaves = leaves.filter((l) => l.userId === u.id);
    // Avoid double-counting leaves already deducted into user.paidLeaves via transaction
    const unSyncedApprovedDays = userLeaves
      .filter((l) => l.status === 'Approved' && !l.balanceDeducted)
      .reduce((acc, l) => acc + (l.days !== null && l.days !== undefined ? Number(l.days) : estimateLeaveDaysServer(l.dates)), 0);
    const totalApprovedDays = userLeaves
      .filter((l) => l.status === 'Approved')
      .reduce((acc, l) => acc + (l.days !== null && l.days !== undefined ? Number(l.days) : estimateLeaveDaysServer(l.dates)), 0);
    const pendingDays = userLeaves
      .filter((l) => l.status === 'Pending')
      .reduce((acc, l) => acc + (l.days !== null && l.days !== undefined ? Number(l.days) : estimateLeaveDaysServer(l.dates)), 0);
    const used = (u.paidLeaves || 0) + unSyncedApprovedDays;
    const remaining = Math.max(0, quota - used);
    const utilizationPct = Math.min(100, Math.round((used / quota) * 100));

    return {
      id: u.id,
      employeeCode: `ZYR-${String(u.id).padStart(3, '0')}`,
      fullName: u.fullName,
      avatarUrl: u.avatarUrl || '',
      department: u.department || 'Unassigned',
      designation: u.jobTitle || '—',
      quota,
      baselineUsed: u.paidLeaves || 0,
      approvedDays: totalApprovedDays,
      used,
      pendingDays,
      remaining,
      utilizationPct,
      totalRequests: userLeaves.length,
    };
  });
}

async function getAdminPayrollSummary() {
  const workingDays = ENV.WORKING_DAYS_PER_MONTH || 26;
  const [users, payments] = await Promise.all([
    prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: { id: 'asc' },
    }),
    prisma.payment.findMany({
      where: { type: 'Salary' },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const salaryPaymentByUser = new Map();
  payments.forEach((p) => {
    if (!salaryPaymentByUser.has(p.userId)) {
      salaryPaymentByUser.set(p.userId, p);
    }
  });

  const rows = users.map((u) => {
    const payableDays = calculatePayableDays(u);
    const proratedBasic = calculateGrossSalary(u.monthlySalary, u);
    const allowances = Math.round(proratedBasic * 0.2 * 100) / 100;
    const grossSalary = Math.round((proratedBasic + allowances) * 100) / 100;
    const pfDeduction = Math.round(proratedBasic * 0.12 * 100) / 100;
    const profTax = proratedBasic > 0 ? 200 : 0;
    const deductions = Math.round((pfDeduction + profTax) * 100) / 100;
    const netSalary = Math.max(0, Math.round((grossSalary - deductions) * 100) / 100);
    const matchedPayment = salaryPaymentByUser.get(u.id);

    return {
      id: u.id,
      employeeCode: `ZYR-${String(u.id).padStart(3, '0')}`,
      fullName: u.fullName,
      email: u.email,
      avatarUrl: u.avatarUrl || '',
      department: u.department || 'Unassigned',
      designation: u.jobTitle || '—',
      employmentStatus:
        u.employmentStatus === 'exited'
          ? 'Inactive'
          : u.employmentStatus === 'on_leave'
            ? 'On Leave'
            : 'Active',
      workingDays,
      payableDays,
      baseSalary: u.monthlySalary,
      proratedBasic,
      allowances,
      grossSalary,
      pfDeduction,
      profTax,
      deductions,
      netSalary,
      status: matchedPayment?.status || 'Pending',
      paymentId: matchedPayment?.id || null,
      note: matchedPayment?.failureReason || matchedPayment?.resolutionNote || '',
      failureReason: matchedPayment?.failureReason || '',
      updatedAt: matchedPayment?.paidAt
        ? new Date(matchedPayment.paidAt).toISOString().slice(0, 10)
        : matchedPayment?.updatedAt
          ? new Date(matchedPayment.updatedAt).toISOString().slice(0, 10)
          : '',
    };
  });

  return {
    rows,
    summary: {
      grossTotal: Math.round(rows.reduce((a, r) => a + r.grossSalary, 0) * 100) / 100,
      deductionsTotal: Math.round(rows.reduce((a, r) => a + r.deductions, 0) * 100) / 100,
      netTotal: Math.round(rows.reduce((a, r) => a + r.netSalary, 0) * 100) / 100,
      paidCount: rows.filter((r) => r.status === 'Paid').length,
      pendingCount: rows.filter((r) => r.status === 'Pending').length,
      failedCount: rows.filter((r) => r.status === 'Failed').length,
      workingDays,
    },
  };
}

async function listAdminPayments() {
  const rows = await prisma.payment.findMany({
    include: {
      user: { select: { fullName: true } },
      resolvedBy: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const payments = rows.map((p) => ({
    id: p.id,
    userId: p.userId,
    name: p.user?.fullName || 'Unknown',
    type: p.type,
    amount: p.amount,
    due: p.dueDate,
    status: p.status,
    paidAt: p.paidAt ? new Date(p.paidAt).toISOString().slice(0, 10) : '',
    failureReason: p.failureReason || '',
    retryCount: Number(p.retryCount || 0),
    lastRetryAt: p.lastRetryAt ? new Date(p.lastRetryAt).toISOString() : null,
    retryHistory: Array.isArray(p.retryHistory) ? p.retryHistory : [],
    resolvedAt: p.resolvedAt ? new Date(p.resolvedAt).toISOString() : null,
    resolvedByName: p.resolvedBy?.fullName || '',
    resolutionNote: p.resolutionNote || '',
  }));

  return {
    payments,
    totals: {
      total: payments.reduce((a, p) => a + p.amount, 0),
      paid: payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0),
      pending: payments.filter((p) => p.status === 'Pending').reduce((a, p) => a + p.amount, 0),
      failed: payments.filter((p) => p.status === 'Failed').reduce((a, p) => a + p.amount, 0),
      reimbursements: payments
        .filter((p) => p.type === 'Reimbursement')
        .reduce((a, p) => a + p.amount, 0),
    },
  };
}

async function updateAdminPaymentStatus(paymentId, status, failureReason = '', actorUserId = null) {
  const numericId = Number(paymentId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid payment ID');
  }
  if (!['Pending', 'Paid', 'Failed'].includes(status)) {
    throw createHttpError(400, 'Payment status must be Pending, Paid, or Failed.');
  }
  const cleanReason = String(failureReason || '').trim().slice(0, 500);
  if (status === 'Failed' && !cleanReason) {
    throw createHttpError(400, 'A failure reason is required when marking a payment as Failed.');
  }

  const existing = await prisma.payment.findUnique({ where: { id: numericId } });
  if (!existing) {
    throw createHttpError(404, 'Payment record not found');
  }

  const data = { status };
  if (status === 'Paid') {
    data.paidAt = new Date();
    if (existing.status === 'Failed') {
      data.resolvedAt = new Date();
      data.resolvedById = actorUserId ? Number(actorUserId) : null;
      data.resolutionNote = cleanReason || 'Resolved and marked Paid';
    }
  } else if (status === 'Failed') {
    data.paidAt = null;
    data.failureReason = cleanReason;
  } else if (status === 'Pending') {
    data.paidAt = null;
    if (existing.status === 'Failed') {
      const prevHistory = Array.isArray(existing.retryHistory) ? existing.retryHistory : [];
      const nextRetry = Number(existing.retryCount || 0) + 1;
      data.retryCount = nextRetry;
      data.lastRetryAt = new Date();
      data.retryHistory = [
        ...prevHistory,
        {
          attempt: nextRetry,
          retriedAt: new Date().toISOString(),
          retriedById: actorUserId ? Number(actorUserId) : null,
          previousReason: existing.failureReason || '',
          note: cleanReason || 'Queued for retry',
        },
      ];
    }
  }

  const updated = await prisma.payment.update({
    where: { id: numericId },
    data,
    include: {
      user: { select: { fullName: true } },
      resolvedBy: { select: { id: true, fullName: true, email: true } },
    },
  });

  return {
    id: updated.id,
    userId: updated.userId,
    name: updated.user?.fullName || 'Unknown',
    type: updated.type,
    amount: updated.amount,
    due: updated.dueDate,
    status: updated.status,
    paidAt: updated.paidAt ? new Date(updated.paidAt).toISOString().slice(0, 10) : '',
    failureReason: updated.failureReason || '',
    retryCount: Number(updated.retryCount || 0),
    lastRetryAt: updated.lastRetryAt ? new Date(updated.lastRetryAt).toISOString() : null,
    retryHistory: Array.isArray(updated.retryHistory) ? updated.retryHistory : [],
    resolvedAt: updated.resolvedAt ? new Date(updated.resolvedAt).toISOString() : null,
    resolvedByName: updated.resolvedBy?.fullName || '',
    resolutionNote: updated.resolutionNote || '',
  };
}

async function getReportsOverview(query = {}) {
  const { department = '' } = query;
  const workingDays = ENV.WORKING_DAYS_PER_MONTH || 26;

  const [users, tasks, leaves, milestones, payments] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        department: true,
        employmentStatus: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
    }),
    prisma.task.findMany({ select: { status: true } }),
    prisma.leaveRequest.findMany({
      select: { status: true, user: { select: { department: true } } },
    }),
    prisma.projectMilestone.findMany({ select: { amount: true, status: true } }),
    prisma.payment.findMany({ select: { amount: true, status: true, type: true } }),
  ]);

  const scopedUsers =
    department && department !== 'all'
      ? users.filter((u) => u.department === department)
      : users;
  const scopedLeaves =
    department && department !== 'all'
      ? leaves.filter((l) => l.user?.department === department)
      : leaves;

  const avgRate = scopedUsers.length
    ? Math.round(
        scopedUsers.reduce(
          (acc, u) => acc + Math.min(100, Math.round((calculatePayableDays(u) / workingDays) * 100)),
          0
        ) / scopedUsers.length
      )
    : 0;

  const tasksCompleted = tasks.filter((t) => t.status === 'Completed').length;
  const contractValue = milestones.reduce((a, m) => a + m.amount, 0);
  const received = milestones.filter((m) => m.status === 'Paid').reduce((a, m) => a + m.amount, 0);

  return {
    workforce: {
      total: scopedUsers.length,
      active: scopedUsers.filter((u) => u.employmentStatus === 'active').length,
      inactive: scopedUsers.filter((u) => u.employmentStatus === 'exited').length,
    },
    attendance: {
      avgRate,
      workingDays,
    },
    leaves: {
      total: scopedLeaves.length,
      pending: scopedLeaves.filter((l) => l.status === 'Pending').length,
      approved: scopedLeaves.filter((l) => l.status === 'Approved').length,
      rejected: scopedLeaves.filter((l) => l.status === 'Rejected').length,
    },
    tasks: {
      total: tasks.length,
      completed: tasksCompleted,
      completionPct: tasks.length ? Math.round((tasksCompleted / tasks.length) * 100) : 0,
    },
    finance: {
      contractValue,
      received,
      pending: contractValue - received,
      collectionPct: contractValue ? Math.round((received / contractValue) * 100) : 0,
      paidPayments: payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0),
    },
  };
}

async function getReportsDepartmentBreakdown() {
  const workingDays = ENV.WORKING_DAYS_PER_MONTH || 26;
  const [users, leaves] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        department: true,
        monthlySalary: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
    }),
    prisma.leaveRequest.findMany({
      select: { userId: true, dates: true, status: true },
    }),
  ]);

  const userDeptMap = new Map(users.map((u) => [u.id, u.department || 'Unassigned']));
  const deptMap = new Map();

  users.forEach((u) => {
    const dept = u.department || 'Unassigned';
    if (!deptMap.has(dept)) {
      deptMap.set(dept, {
        department: dept,
        headcount: 0,
        attSum: 0,
        leaveUsed: 0,
        leavePending: 0,
        grossPayroll: 0,
        deductions: 0,
        netPayroll: 0,
      });
    }
    const row = deptMap.get(dept);
    row.headcount += 1;
    row.attSum += Math.min(100, Math.round((calculatePayableDays(u) / workingDays) * 100));
    row.leaveUsed += u.paidLeaves || 0;

    const proratedBasic = calculateGrossSalary(u.monthlySalary, u);
    const allowances = Math.round(proratedBasic * 0.2 * 100) / 100;
    const gross = Math.round((proratedBasic + allowances) * 100) / 100;
    const pf = Math.round(proratedBasic * 0.12 * 100) / 100;
    const pt = proratedBasic > 0 ? 200 : 0;
    const ded = Math.round((pf + pt) * 100) / 100;

    row.grossPayroll += gross;
    row.deductions += ded;
    row.netPayroll += Math.max(0, Math.round((gross - ded) * 100) / 100);
  });

  leaves.forEach((l) => {
    const dept = userDeptMap.get(l.userId) || 'Unassigned';
    const row = deptMap.get(dept);
    if (!row) return;
    const days = estimateLeaveDaysServer(l.dates);
    if (l.status === 'Approved') row.leaveUsed += days;
    if (l.status === 'Pending') row.leavePending += days;
  });

  return {
    departments: Array.from(deptMap.values())
      .map((d) => ({
        department: d.department,
        chartLabel: d.department.length > 10 ? `${d.department.slice(0, 9)}…` : d.department,
        headcount: d.headcount,
        avgAttendance: d.headcount ? Math.round(d.attSum / d.headcount) : 0,
        leaveUsed: d.leaveUsed,
        leavePending: d.leavePending,
        grossPayroll: Math.round(d.grossPayroll * 100) / 100,
        deductions: Math.round(d.deductions * 100) / 100,
        netPayroll: Math.round(d.netPayroll * 100) / 100,
      }))
      .sort((a, b) => b.headcount - a.headcount || b.netPayroll - a.netPayroll),
  };
}

function formatOrgCode(prefix, num) {
  return `${prefix}-${String(num).padStart(3, '0')}`;
}

function nextOrgCode(existingCodes = [], prefix = 'DEP') {
  let maxNum = 0;
  const used = new Set();
  const rx = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const code of existingCodes) {
    const up = String(code || '').toUpperCase();
    used.add(up);
    const m = up.match(rx);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  let candidate = maxNum + 1;
  while (used.has(formatOrgCode(prefix, candidate))) candidate += 1;
  return formatOrgCode(prefix, candidate);
}

function validateOrgStatus(status) {
  if (status === undefined || status === null || status === '') return 'Active';
  if (!['Active', 'Inactive'].includes(status)) {
    throw createHttpError(400, 'Status must be Active or Inactive.');
  }
  return status;
}

function handlePrismaOrgError(err, entityLabel) {
  if (err && err.code === 'P2002') {
    throw createHttpError(409, `A ${entityLabel} with that unique code or name already exists.`);
  }
  if (err && err.code === 'P2003') {
    throw createHttpError(
      409,
      `Cannot complete this operation because this ${entityLabel} is still referenced by other records.`
    );
  }
  throw err;
}

async function resolveOrgLinks({
  department = '',
  departmentId = undefined,
  designation = '',
  designationId = undefined,
  existingDepartmentId = null,
  existingDesignationId = null,
  isNewAssignment = false,
} = {}) {
  const cleanDeptName = String(department || '').trim();
  const cleanDesigName = String(designation || '').trim();
  let deptRow = null;

  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    const numericDeptId = Number(departmentId);
    if (!Number.isInteger(numericDeptId) || numericDeptId <= 0) {
      throw createHttpError(400, 'Invalid departmentId.');
    }
    deptRow = await prisma.department.findUnique({ where: { id: numericDeptId } });
    if (!deptRow) {
      throw createHttpError(404, 'Selected department does not exist.');
    }
  } else if (cleanDeptName) {
    deptRow = await prisma.department.findFirst({
      where: { name: { equals: cleanDeptName, mode: 'insensitive' } },
    });
  }

  if (deptRow) {
    const changingDept = isNewAssignment || deptRow.id !== existingDepartmentId;
    if (changingDept && deptRow.status !== 'Active') {
      throw createHttpError(
        400,
        `Cannot assign to inactive department "${deptRow.name}".`
      );
    }
  }

  let desigRow = null;
  if (designationId !== undefined && designationId !== null && designationId !== '') {
    const numericDesigId = Number(designationId);
    if (!Number.isInteger(numericDesigId) || numericDesigId <= 0) {
      throw createHttpError(400, 'Invalid designationId.');
    }
    desigRow = await prisma.designation.findUnique({ where: { id: numericDesigId } });
    if (!desigRow) {
      throw createHttpError(404, 'Selected designation does not exist.');
    }
  } else if (cleanDesigName && deptRow) {
    desigRow = await prisma.designation.findFirst({
      where: {
        departmentId: deptRow.id,
        name: { equals: cleanDesigName, mode: 'insensitive' },
      },
    });
  }

  if (desigRow) {
    if (deptRow && desigRow.departmentId !== deptRow.id) {
      throw createHttpError(
        400,
        `Designation "${desigRow.name}" does not belong to department "${deptRow.name}".`
      );
    }
    const changingDesig = isNewAssignment || desigRow.id !== existingDesignationId;
    if (changingDesig && desigRow.status !== 'Active') {
      throw createHttpError(
        400,
        `Cannot assign inactive designation "${desigRow.name}".`
      );
    }
  }

  return {
    department: deptRow ? deptRow.name : cleanDeptName,
    departmentId: deptRow ? deptRow.id : null,
    jobTitle: desigRow ? desigRow.name : cleanDesigName,
    designationId: desigRow ? desigRow.id : null,
  };
}

function formatDepartmentRow(dept, users, workingDays) {
  const assigned = users.filter(
    (u) =>
      u.departmentId === dept.id ||
      (u.departmentId == null &&
        String(u.department || '').toLowerCase() === String(dept.name || '').toLowerCase())
  );
  const totalEmp = users.length;
  const activeCount = assigned.filter((u) => u.employmentStatus !== 'exited').length;
  const avgAttendance = assigned.length
    ? Math.round(
        assigned.reduce(
          (acc, u) => acc + Math.min(100, Math.round((calculatePayableDays(u) / workingDays) * 100)),
          0
        ) / assigned.length
      )
    : 0;
  const netPayroll = assigned.reduce((acc, u) => {
    const basic = calculateGrossSalary(u.monthlySalary, u);
    const gross = basic + Math.round(basic * 0.2 * 100) / 100;
    const ded = Math.round(basic * 0.12 * 100) / 100 + (basic > 0 ? 200 : 0);
    return acc + Math.max(0, gross - ded);
  }, 0);

  return {
    id: dept.id,
    code: dept.code,
    name: dept.name,
    description: dept.description || '',
    headId: dept.headId ?? null,
    headName: dept.head?.fullName || '',
    headCode: dept.head?.id ? `ZYR-${String(dept.head.id).padStart(3, '0')}` : '',
    headAvatarUrl: '',
    budget: dept.budget ?? 0,
    status: dept.status || 'Active',
    employeeCount: assigned.length,
    activeCount,
    share: totalEmp ? Math.round((assigned.length / totalEmp) * 100) : 0,
    avgAttendance,
    netPayroll: Math.round(netPayroll * 100) / 100,
    designationCount: dept._count?.designations ?? 0,
    invitationCount: dept._count?.invitations ?? 0,
    createdAt: dept.createdAt ? new Date(dept.createdAt).toISOString().slice(0, 10) : '',
    updatedAt: dept.updatedAt ? new Date(dept.updatedAt).toISOString().slice(0, 10) : '',
    persistence: 'API / Database',
  };
}

async function listAdminDepartments() {
  const workingDays = ENV.WORKING_DAYS_PER_MONTH || 26;
  const [depts, users] = await Promise.all([
    prisma.department.findMany({
      include: {
        head: { select: { id: true, fullName: true } },
        _count: { select: { users: true, designations: true, invitations: true } },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        department: true,
        departmentId: true,
        employmentStatus: true,
        monthlySalary: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
    }),
  ]);

  return {
    departments: depts.map((d) => formatDepartmentRow(d, users, workingDays)),
    persistence: 'API / Database',
  };
}

async function createAdminDepartment(payload = {}) {
  const cleanName = String(payload.name || '').trim();
  const budget = payload.budget === '' || payload.budget === undefined ? 0 : Number(payload.budget);
  const status = validateOrgStatus(payload.status);
  const headId =
    payload.headId !== undefined && payload.headId !== null && payload.headId !== ''
      ? Number(payload.headId)
      : null;

  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Department name must be at least 2 characters.');
  }
  if (Number.isNaN(budget) || budget < 0) {
    throw createHttpError(400, 'Budget must be a non-negative number.');
  }
  if (headId !== null) {
    if (!Number.isInteger(headId) || headId <= 0) {
      throw createHttpError(400, 'Invalid department head ID.');
    }
    const headUser = await prisma.user.findUnique({ where: { id: headId }, select: { id: true } });
    if (!headUser) throw createHttpError(404, 'Selected department head does not exist.');
  }

  const allDepts = await prisma.department.findMany({ select: { code: true, name: true } });
  const cleanCode = payload.code
    ? String(payload.code).trim().toUpperCase()
    : nextOrgCode(allDepts.map((d) => d.code), 'DEP');

  if (allDepts.some((d) => d.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Department code "${cleanCode}" already exists.`);
  }
  if (allDepts.some((d) => d.name.toLowerCase() === cleanName.toLowerCase())) {
    throw createHttpError(409, `Department "${cleanName}" already exists.`);
  }

  try {
    const created = await prisma.department.create({
      data: {
        code: cleanCode,
        name: cleanName,
        description: String(payload.description || '').trim(),
        headId,
        budget,
        status,
      },
      include: {
        head: { select: { id: true, fullName: true } },
        _count: { select: { users: true, designations: true, invitations: true } },
      },
    });
    const users = await prisma.user.findMany({
      select: {
        id: true,
        department: true,
        departmentId: true,
        employmentStatus: true,
        monthlySalary: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
    });
    return {
      department: formatDepartmentRow(created, users, ENV.WORKING_DAYS_PER_MONTH || 26),
    };
  } catch (err) {
    handlePrismaOrgError(err, 'department');
  }
}

async function updateAdminDepartment(id, payload = {}) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid department ID.');
  }
  const existing = await prisma.department.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Department not found.');

  const cleanCode =
    payload.code !== undefined ? String(payload.code).trim().toUpperCase() : existing.code;
  const cleanName =
    payload.name !== undefined ? String(payload.name).trim() : existing.name;
  const budget =
    payload.budget !== undefined
      ? payload.budget === ''
        ? 0
        : Number(payload.budget)
      : existing.budget;
  const status = payload.status !== undefined ? validateOrgStatus(payload.status) : existing.status;
  const headId =
    payload.headId !== undefined
      ? payload.headId === '' || payload.headId === null
        ? null
        : Number(payload.headId)
      : existing.headId;

  if (!cleanCode) throw createHttpError(400, 'Department code is required.');
  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Department name must be at least 2 characters.');
  }
  if (Number.isNaN(budget) || budget < 0) {
    throw createHttpError(400, 'Budget must be a non-negative number.');
  }
  if (headId !== null) {
    if (!Number.isInteger(headId) || headId <= 0) {
      throw createHttpError(400, 'Invalid department head ID.');
    }
    const headUser = await prisma.user.findUnique({ where: { id: headId }, select: { id: true } });
    if (!headUser) throw createHttpError(404, 'Selected department head does not exist.');
  }

  const otherDepts = await prisma.department.findMany({
    where: { id: { not: numericId } },
    select: { code: true, name: true },
  });
  if (otherDepts.some((d) => d.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Department code "${cleanCode}" is already used.`);
  }
  if (otherDepts.some((d) => d.name.toLowerCase() === cleanName.toLowerCase())) {
    throw createHttpError(409, `Department "${cleanName}" already exists.`);
  }

  const nameChanged = cleanName !== existing.name;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.department.update({
        where: { id: numericId },
        data: {
          code: cleanCode,
          name: cleanName,
          description:
            payload.description !== undefined
              ? String(payload.description).trim()
              : existing.description,
          headId,
          budget,
          status,
        },
        include: {
          head: { select: { id: true, fullName: true } },
          _count: { select: { users: true, designations: true, invitations: true } },
        },
      });

      let updatedUsers = 0;
      let updatedInvites = 0;
      if (nameChanged) {
        const userRes = await tx.user.updateMany({
          where: {
            OR: [
              { departmentId: numericId },
              {
                departmentId: null,
                department: { equals: existing.name, mode: 'insensitive' },
              },
            ],
          },
          data: { department: cleanName, departmentId: numericId },
        });
        const inviteRes = await tx.invitation.updateMany({
          where: {
            status: 'Pending',
            OR: [
              { departmentId: numericId },
              {
                departmentId: null,
                department: { equals: existing.name, mode: 'insensitive' },
              },
            ],
          },
          data: { department: cleanName, departmentId: numericId },
        });
        updatedUsers = userRes.count;
        updatedInvites = inviteRes.count;
      }

      return { updated, updatedUsers, updatedInvites };
    });

    const users = await prisma.user.findMany({
      select: {
        id: true,
        department: true,
        departmentId: true,
        employmentStatus: true,
        monthlySalary: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
    });
    return {
      department: formatDepartmentRow(result.updated, users, ENV.WORKING_DAYS_PER_MONTH || 26),
      updatedUsers: result.updatedUsers,
      updatedInvites: result.updatedInvites,
    };
  } catch (err) {
    handlePrismaOrgError(err, 'department');
  }
}

async function updateAdminDepartmentStatus(id, status) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid department ID.');
  }
  const nextStatus = validateOrgStatus(status);
  const existing = await prisma.department.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Department not found.');

  const updated = await prisma.department.update({
    where: { id: numericId },
    data: { status: nextStatus },
    include: {
      head: { select: { id: true, fullName: true } },
      _count: { select: { users: true, designations: true, invitations: true } },
    },
  });
  const users = await prisma.user.findMany({
    select: {
      id: true,
      department: true,
      departmentId: true,
      employmentStatus: true,
      monthlySalary: true,
      presentDays: true,
      paidLeaves: true,
      holidays: true,
      halfDays: true,
    },
  });
  return {
    department: formatDepartmentRow(updated, users, ENV.WORKING_DAYS_PER_MONTH || 26),
  };
}

async function deleteAdminDepartment(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid department ID.');
  }
  const existing = await prisma.department.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Department not found.');

  const [userCount, designationCount, inviteCount] = await Promise.all([
    prisma.user.count({
      where: {
        OR: [
          { departmentId: numericId },
          {
            departmentId: null,
            department: { equals: existing.name, mode: 'insensitive' },
          },
        ],
      },
    }),
    prisma.designation.count({ where: { departmentId: numericId } }),
    prisma.invitation.count({
      where: {
        status: 'Pending',
        OR: [
          { departmentId: numericId },
          {
            departmentId: null,
            department: { equals: existing.name, mode: 'insensitive' },
          },
        ],
      },
    }),
  ]);

  if (userCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${userCount} employee(s) are assigned. Reassign them first or mark Inactive.`
    );
  }
  if (designationCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${designationCount} designation(s) belong to it.`
    );
  }
  if (inviteCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${inviteCount} pending invitation(s) reference it.`
    );
  }

  try {
    await prisma.department.delete({ where: { id: numericId } });
    return { deleted: true, id: numericId };
  } catch (err) {
    handlePrismaOrgError(err, 'department');
  }
}

async function renameAdminDepartment(oldName, newName) {
  const cleanOld = String(oldName || '').trim();
  const cleanNew = String(newName || '').trim();

  if (!cleanOld || !cleanNew || cleanNew.length < 2) {
    throw createHttpError(400, 'Both oldName and a valid newName (min 2 chars) are required.');
  }
  if (cleanOld.toLowerCase() === cleanNew.toLowerCase()) {
    return { updatedUsers: 0, updatedInvites: 0, oldName: cleanOld, newName: cleanNew };
  }

  const existingDept = await prisma.department.findFirst({
    where: { name: { equals: cleanOld, mode: 'insensitive' } },
  });
  if (existingDept) {
    const res = await updateAdminDepartment(existingDept.id, { name: cleanNew });
    return {
      oldName: cleanOld,
      newName: res.department.name,
      department: res.department,
      updatedUsers: res.updatedUsers,
      updatedInvites: res.updatedInvites,
    };
  }

  // Fallback for legacy un-backfilled records: reject collision and update strings atomically
  const existingUsers = await prisma.user.findMany({ select: { department: true } });
  const collision = existingUsers.some(
    (u) =>
      u.department &&
      u.department.toLowerCase() === cleanNew.toLowerCase() &&
      u.department.toLowerCase() !== cleanOld.toLowerCase()
  );
  if (collision) {
    throw createHttpError(409, `Department "${cleanNew}" already exists.`);
  }

  const [userResult, inviteResult] = await prisma.$transaction([
    prisma.user.updateMany({
      where: { department: { equals: cleanOld, mode: 'insensitive' } },
      data: { department: cleanNew },
    }),
    prisma.invitation.updateMany({
      where: { department: { equals: cleanOld, mode: 'insensitive' }, status: 'Pending' },
      data: { department: cleanNew },
    }),
  ]);

  return {
    oldName: cleanOld,
    newName: cleanNew,
    updatedUsers: userResult.count,
    updatedInvites: inviteResult.count,
  };
}

function formatDesignationRow(desig, users) {
  const deptName = desig.department?.name || '';
  const assigned = users.filter(
    (u) =>
      u.designationId === desig.id ||
      (u.designationId == null &&
        String(u.jobTitle || '').toLowerCase() === String(desig.name || '').toLowerCase() &&
        String(u.department || '').toLowerCase() === String(deptName).toLowerCase())
  );

  return {
    id: desig.id,
    code: desig.code,
    name: desig.name,
    description: desig.description || '',
    departmentId: desig.departmentId,
    department: deptName,
    departmentStatus: desig.department?.status || 'Active',
    level: desig.level || 'Mid',
    minSalary: desig.minSalary ?? 0,
    maxSalary: desig.maxSalary ?? 0,
    status: desig.status || 'Active',
    employeeCount: assigned.length,
    activeCount: assigned.filter((u) => u.employmentStatus !== 'exited').length,
    createdAt: desig.createdAt ? new Date(desig.createdAt).toISOString().slice(0, 10) : '',
    updatedAt: desig.updatedAt ? new Date(desig.updatedAt).toISOString().slice(0, 10) : '',
    persistence: 'API / Database',
  };
}

async function listAdminDesignations() {
  const [rows, users] = await Promise.all([
    prisma.designation.findMany({
      include: { department: { select: { id: true, code: true, name: true, status: true } } },
      orderBy: { id: 'asc' },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        jobTitle: true,
        department: true,
        designationId: true,
        departmentId: true,
        employmentStatus: true,
      },
    }),
  ]);

  return {
    designations: rows.map((d) => formatDesignationRow(d, users)),
    persistence: 'API / Database',
  };
}

async function resolveDepartmentForDesignation({ departmentId, department }) {
  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    const id = Number(departmentId);
    if (!Number.isInteger(id) || id <= 0) throw createHttpError(400, 'Invalid departmentId.');
    const found = await prisma.department.findUnique({ where: { id } });
    if (!found) throw createHttpError(404, 'Selected department does not exist.');
    return found;
  }
  const cleanName = String(department || '').trim();
  if (!cleanName) throw createHttpError(400, 'Department is required.');
  const found = await prisma.department.findFirst({
    where: { name: { equals: cleanName, mode: 'insensitive' } },
  });
  if (!found) throw createHttpError(404, `Department "${cleanName}" does not exist.`);
  return found;
}

async function createAdminDesignation(payload = {}) {
  const cleanName = String(payload.name || '').trim();
  const minSalary = Number(payload.minSalary ?? 0);
  const maxSalary = Number(payload.maxSalary ?? 0);
  const status = validateOrgStatus(payload.status);

  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Designation name must be at least 2 characters.');
  }
  if (Number.isNaN(minSalary) || minSalary < 0) {
    throw createHttpError(400, 'Minimum salary cannot be negative.');
  }
  if (Number.isNaN(maxSalary) || maxSalary < minSalary) {
    throw createHttpError(400, 'Maximum salary must be greater than or equal to minimum salary.');
  }

  const dept = await resolveDepartmentForDesignation({
    departmentId: payload.departmentId,
    department: payload.department,
  });
  if (dept.status !== 'Active') {
    throw createHttpError(
      400,
      `Cannot create a designation under inactive department "${dept.name}".`
    );
  }

  const allDesigs = await prisma.designation.findMany({
    select: { code: true, name: true, departmentId: true },
  });
  const cleanCode = payload.code
    ? String(payload.code).trim().toUpperCase()
    : nextOrgCode(allDesigs.map((d) => d.code), 'DES');

  if (allDesigs.some((d) => d.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Designation code "${cleanCode}" already exists.`);
  }
  if (
    allDesigs.some(
      (d) => d.departmentId === dept.id && d.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw createHttpError(409, `Designation "${cleanName}" already exists in ${dept.name}.`);
  }

  try {
    const created = await prisma.designation.create({
      data: {
        code: cleanCode,
        name: cleanName,
        description: String(payload.description || '').trim(),
        departmentId: dept.id,
        level: String(payload.level || 'Mid').trim() || 'Mid',
        minSalary,
        maxSalary,
        status,
      },
      include: { department: { select: { id: true, code: true, name: true, status: true } } },
    });
    const users = await prisma.user.findMany({
      select: {
        id: true,
        jobTitle: true,
        department: true,
        designationId: true,
        departmentId: true,
        employmentStatus: true,
      },
    });
    return { designation: formatDesignationRow(created, users) };
  } catch (err) {
    handlePrismaOrgError(err, 'designation');
  }
}

async function updateAdminDesignation(id, payload = {}) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid designation ID.');
  }
  const existing = await prisma.designation.findUnique({
    where: { id: numericId },
    include: { department: { select: { id: true, name: true, status: true } } },
  });
  if (!existing) throw createHttpError(404, 'Designation not found.');

  const cleanCode =
    payload.code !== undefined ? String(payload.code).trim().toUpperCase() : existing.code;
  const cleanName =
    payload.name !== undefined ? String(payload.name).trim() : existing.name;
  const minSalary =
    payload.minSalary !== undefined ? Number(payload.minSalary) : existing.minSalary;
  const maxSalary =
    payload.maxSalary !== undefined ? Number(payload.maxSalary) : existing.maxSalary;
  const status = payload.status !== undefined ? validateOrgStatus(payload.status) : existing.status;

  if (!cleanCode) throw createHttpError(400, 'Designation code is required.');
  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Designation name must be at least 2 characters.');
  }
  if (Number.isNaN(minSalary) || minSalary < 0) {
    throw createHttpError(400, 'Minimum salary cannot be negative.');
  }
  if (Number.isNaN(maxSalary) || maxSalary < minSalary) {
    throw createHttpError(400, 'Maximum salary must be greater than or equal to minimum salary.');
  }

  const targetDept =
    payload.departmentId !== undefined || payload.department !== undefined
      ? await resolveDepartmentForDesignation({
          departmentId: payload.departmentId,
          department: payload.department,
        })
      : existing.department;

  if (targetDept.id !== existing.departmentId && targetDept.status !== 'Active') {
    throw createHttpError(
      400,
      `Cannot move designation to inactive department "${targetDept.name}".`
    );
  }

  const otherDesigs = await prisma.designation.findMany({
    where: { id: { not: numericId } },
    select: { code: true, name: true, departmentId: true },
  });
  if (otherDesigs.some((d) => d.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Designation code "${cleanCode}" is already taken.`);
  }
  if (
    otherDesigs.some(
      (d) => d.departmentId === targetDept.id && d.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw createHttpError(409, `Designation "${cleanName}" already exists in ${targetDept.name}.`);
  }

  const nameOrDeptChanged =
    cleanName !== existing.name || targetDept.id !== existing.departmentId;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.designation.update({
        where: { id: numericId },
        data: {
          code: cleanCode,
          name: cleanName,
          description:
            payload.description !== undefined
              ? String(payload.description).trim()
              : existing.description,
          departmentId: targetDept.id,
          level: payload.level !== undefined ? String(payload.level).trim() || 'Mid' : existing.level,
          minSalary,
          maxSalary,
          status,
        },
        include: { department: { select: { id: true, code: true, name: true, status: true } } },
      });

      let updatedUsers = 0;
      let updatedInvites = 0;
      if (nameOrDeptChanged) {
        const userRes = await tx.user.updateMany({
          where: {
            OR: [
              { designationId: numericId },
              {
                designationId: null,
                jobTitle: { equals: existing.name, mode: 'insensitive' },
                department: { equals: existing.department.name, mode: 'insensitive' },
              },
            ],
          },
          data: {
            jobTitle: cleanName,
            department: targetDept.name,
            designationId: numericId,
            departmentId: targetDept.id,
          },
        });
        const inviteRes = await tx.invitation.updateMany({
          where: {
            status: 'Pending',
            OR: [
              { designationId: numericId },
              {
                designationId: null,
                jobTitle: { equals: existing.name, mode: 'insensitive' },
                department: { equals: existing.department.name, mode: 'insensitive' },
              },
            ],
          },
          data: {
            jobTitle: cleanName,
            department: targetDept.name,
            designationId: numericId,
            departmentId: targetDept.id,
          },
        });
        updatedUsers = userRes.count;
        updatedInvites = inviteRes.count;
      }

      return { updated, updatedUsers, updatedInvites };
    });

    const users = await prisma.user.findMany({
      select: {
        id: true,
        jobTitle: true,
        department: true,
        designationId: true,
        departmentId: true,
        employmentStatus: true,
      },
    });
    return {
      designation: formatDesignationRow(result.updated, users),
      updatedUsers: result.updatedUsers,
      updatedInvites: result.updatedInvites,
    };
  } catch (err) {
    handlePrismaOrgError(err, 'designation');
  }
}

async function updateAdminDesignationStatus(id, status) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid designation ID.');
  }
  const nextStatus = validateOrgStatus(status);
  const existing = await prisma.designation.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Designation not found.');

  const updated = await prisma.designation.update({
    where: { id: numericId },
    data: { status: nextStatus },
    include: { department: { select: { id: true, code: true, name: true, status: true } } },
  });
  const users = await prisma.user.findMany({
    select: {
      id: true,
      jobTitle: true,
      department: true,
      designationId: true,
      departmentId: true,
      employmentStatus: true,
    },
  });
  return { designation: formatDesignationRow(updated, users) };
}

async function deleteAdminDesignation(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid designation ID.');
  }
  const existing = await prisma.designation.findUnique({
    where: { id: numericId },
    include: { department: { select: { name: true } } },
  });
  if (!existing) throw createHttpError(404, 'Designation not found.');

  const [userCount, inviteCount] = await Promise.all([
    prisma.user.count({
      where: {
        OR: [
          { designationId: numericId },
          {
            designationId: null,
            jobTitle: { equals: existing.name, mode: 'insensitive' },
            department: { equals: existing.department.name, mode: 'insensitive' },
          },
        ],
      },
    }),
    prisma.invitation.count({
      where: {
        status: 'Pending',
        OR: [
          { designationId: numericId },
          {
            designationId: null,
            jobTitle: { equals: existing.name, mode: 'insensitive' },
            department: { equals: existing.department.name, mode: 'insensitive' },
          },
        ],
      },
    }),
  ]);

  if (userCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${userCount} employee(s) are assigned. Reassign them first or mark Inactive.`
    );
  }
  if (inviteCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${inviteCount} pending invitation(s) reference it.`
    );
  }

  try {
    await prisma.designation.delete({ where: { id: numericId } });
    return { deleted: true, id: numericId };
  } catch (err) {
    handlePrismaOrgError(err, 'designation');
  }
}

async function renameAdminDesignation({ oldName, newName, oldDepartment, newDepartment } = {}) {
  const cleanOldName = String(oldName || '').trim();
  const cleanNewName = String(newName || '').trim();
  const cleanOldDept = String(oldDepartment || '').trim();
  const cleanNewDept = String(newDepartment || cleanOldDept).trim();

  if (!cleanOldName || !cleanNewName || cleanNewName.length < 2 || !cleanOldDept || !cleanNewDept) {
    throw createHttpError(
      400,
      'oldName, valid newName (min 2 chars), oldDepartment, and newDepartment are required.'
    );
  }

  const unchanged =
    cleanOldName.toLowerCase() === cleanNewName.toLowerCase() &&
    cleanOldDept.toLowerCase() === cleanNewDept.toLowerCase();
  if (unchanged) {
    return { updatedUsers: 0, updatedInvites: 0 };
  }

  const existingDesig = await prisma.designation.findFirst({
    where: {
      name: { equals: cleanOldName, mode: 'insensitive' },
      department: { name: { equals: cleanOldDept, mode: 'insensitive' } },
    },
  });
  if (existingDesig) {
    const res = await updateAdminDesignation(existingDesig.id, {
      name: cleanNewName,
      department: cleanNewDept,
    });
    return {
      oldName: cleanOldName,
      newName: res.designation.name,
      oldDepartment: cleanOldDept,
      newDepartment: res.designation.department,
      designation: res.designation,
      updatedUsers: res.updatedUsers,
      updatedInvites: res.updatedInvites,
    };
  }

  // Fallback for legacy un-backfilled records
  const existingUsers = await prisma.user.findMany({
    select: { jobTitle: true, department: true },
  });
  const collision = existingUsers.some(
    (u) =>
      u.jobTitle &&
      u.department &&
      u.jobTitle.toLowerCase() === cleanNewName.toLowerCase() &&
      u.department.toLowerCase() === cleanNewDept.toLowerCase() &&
      !(
        u.jobTitle.toLowerCase() === cleanOldName.toLowerCase() &&
        u.department.toLowerCase() === cleanOldDept.toLowerCase()
      )
  );
  if (collision) {
    throw createHttpError(409, `Designation "${cleanNewName}" already exists in ${cleanNewDept}.`);
  }

  const [userResult, inviteResult] = await prisma.$transaction([
    prisma.user.updateMany({
      where: {
        jobTitle: { equals: cleanOldName, mode: 'insensitive' },
        department: { equals: cleanOldDept, mode: 'insensitive' },
      },
      data: { jobTitle: cleanNewName, department: cleanNewDept },
    }),
    prisma.invitation.updateMany({
      where: {
        jobTitle: { equals: cleanOldName, mode: 'insensitive' },
        department: { equals: cleanOldDept, mode: 'insensitive' },
        status: 'Pending',
      },
      data: { jobTitle: cleanNewName, department: cleanNewDept },
    }),
  ]);

  return {
    oldName: cleanOldName,
    newName: cleanNewName,
    oldDepartment: cleanOldDept,
    newDepartment: cleanNewDept,
    updatedUsers: userResult.count,
    updatedInvites: inviteResult.count,
  };
}

const SAFE_INVITE_SELECT = {
  id: true,
  email: true,
  access: true,
  status: true,
  jobTitle: true,
  department: true,
  departmentId: true,
  designationId: true,
  expiresAt: true,
  createdAt: true,
};

async function listAdminUsers(query = {}) {
  const { search = '', department = '', role = '', status = '' } = query;
  const where = {};
  if (department && department !== 'all') where.department = department;
  if (role && ['user', 'hr', 'admin'].includes(role)) where.role = role;
  if (status === 'Inactive') where.employmentStatus = 'exited';
  else if (status === 'Active') where.employmentStatus = { not: 'exited' };

  const rows = await prisma.user.findMany({
    where,
    select: SAFE_USER_SELECT,
    orderBy: { id: 'asc' },
  });

  let users = rows.map(formatEmployeeRecord);
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    users = users.filter((u) =>
      `${u.employeeCode} ${u.fullName} ${u.email} ${u.department} ${u.designation} ${u.role}`
        .toLowerCase()
        .includes(q)
    );
  }
  return { users };
}

async function requestAdminUserPasswordReset(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid user ID');
  }
  const existing = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true, fullName: true, email: true, employmentStatus: true },
  });
  if (!existing) {
    throw createHttpError(404, 'User not found');
  }
  if (existing.employmentStatus === 'exited') {
    throw createHttpError(400, 'Cannot send a password reset link to a deactivated account.');
  }

  const { rawToken, tokenHash } = generatePasswordResetToken();
  const expiresAt = new Date(Date.now() + (ENV.RESET_TOKEN_TTL_MINUTES || 60) * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: existing.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.passwordResetToken.create({
      data: {
        userId: existing.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  const mailResult = await sendPasswordResetEmail({
    to: existing.email,
    recipientName: existing.fullName,
    rawToken,
    expiresMinutes: ENV.RESET_TOKEN_TTL_MINUTES || 60,
  });

  // Security: NEVER return rawToken or log it. Report SMTP delivery honestly.
  return {
    requested: true,
    userId: existing.id,
    emailSent: Boolean(mailResult.sent),
    deliveryStatus: mailResult.sent ? 'sent' : mailResult.reason || 'SMTP_SEND_FAILED',
    expiresAt: expiresAt.toISOString(),
    message: mailResult.sent
      ? 'Password reset email sent successfully.'
      : `Password reset token created, but email was NOT delivered (${mailResult.reason}). Check SMTP configuration.`,
  };
}

async function listAdminUserSessions(userId) {
  const numericId = Number(userId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid user ID');
  }
  const existing = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'User not found');
  }

  const rows = await prisma.userSession.findMany({
    where: { userId: numericId },
    select: {
      id: true,
      sessionId: true,
      userId: true,
      userAgent: true,
      ipAddress: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const now = Date.now();
  return {
    sessions: rows.map((s) => ({
      id: s.id,
      sessionId: s.sessionId,
      sessionHint: `${String(s.sessionId).slice(0, 8)}…`,
      userAgent: s.userAgent || 'Unknown device',
      ipAddress: s.ipAddress || '—',
      createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : null,
      expiresAt: s.expiresAt ? new Date(s.expiresAt).toISOString() : null,
      revokedAt: s.revokedAt ? new Date(s.revokedAt).toISOString() : null,
      status: s.revokedAt
        ? 'Revoked'
        : new Date(s.expiresAt).getTime() <= now
          ? 'Expired'
          : 'Active',
    })),
    persistence: 'API / Database',
  };
}

async function revokeAdminSession(sessionId, actorUserId) {
  const cleanSid = String(sessionId || '').trim();
  if (!cleanSid) throw createHttpError(400, 'Session ID is required');
  const existing = await prisma.userSession.findUnique({
    where: { sessionId: cleanSid },
    select: { sessionId: true, userId: true, revokedAt: true },
  });
  if (!existing) throw createHttpError(404, 'Session not found');
  await revokeSessionById(cleanSid, actorUserId);
  return { revoked: true, sessionId: cleanSid, userId: existing.userId };
}

async function revokeAllAdminUserSessions(userId, actorUserId) {
  const numericId = Number(userId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid user ID');
  }
  const existing = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true },
  });
  if (!existing) throw createHttpError(404, 'User not found');
  const result = await revokeAllUserSessions(numericId, actorUserId);
  return { revoked: true, userId: numericId, revokedCount: result.count || 0 };
}

async function listAdminInvitations() {
  const rows = await prisma.invitation.findMany({
    select: SAFE_INVITE_SELECT,
    orderBy: { createdAt: 'desc' },
  });
  return {
    invitations: rows.map((inv) => ({
      id: inv.id,
      email: inv.email,
      department: inv.department || '—',
      departmentId: inv.departmentId ?? null,
      designation: inv.jobTitle || '—',
      designationId: inv.designationId ?? null,
      access: inv.access,
      status: inv.status,
      expiresAt: inv.expiresAt ? new Date(inv.expiresAt).toISOString().slice(0, 10) : '',
      createdAt: inv.createdAt ? new Date(inv.createdAt).toISOString().slice(0, 10) : '',
      persistence: 'API / Database',
    })),
  };
}

async function createAdminInvitation(payload = {}, invitedById, callerAuth = null) {
  const email = String(payload.email || '').trim().toLowerCase();
  const access = ['user', 'hr', 'admin'].includes(payload.access) ? payload.access : 'user';
  const department = payload.department ? String(payload.department).trim() : null;
  const jobTitle = payload.jobTitle ? String(payload.jobTitle).trim() : null;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createHttpError(400, 'A valid email address is required.');
  }

  if (callerAuth && getSystemRoleRank(access) > getSystemRoleRank(callerAuth.user.role)) {
    throw createHttpError(
      403,
      `Forbidden: you cannot invite a user with "${access}" privileges.`
    );
  }

  const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) {
    throw createHttpError(409, `An account with email "${email}" already exists.`);
  }

  const existingInvite = await prisma.invitation.findFirst({
    where: { email, status: 'Pending' },
    select: { id: true },
  });
  if (existingInvite) {
    throw createHttpError(409, `A pending invitation already exists for "${email}".`);
  }

  const token = generateInviteToken();
  const orgLinks = await resolveOrgLinks({
    department: department || '',
    departmentId: payload.departmentId,
    designation: jobTitle || '',
    designationId: payload.designationId,
    isNewAssignment: true,
  });

  const created = await prisma.invitation.create({
    data: {
      email,
      access,
      department: orgLinks.department || null,
      departmentId: orgLinks.departmentId,
      jobTitle: orgLinks.jobTitle || null,
      designationId: orgLinks.designationId,
      token,
      invitedById,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    select: SAFE_INVITE_SELECT,
  });

  // Security: return SAFE_INVITE_SELECT only — never expose raw token in list/audit responses.
  return {
    invitation: {
      id: created.id,
      email: created.email,
      department: created.department || '—',
      departmentId: created.departmentId ?? null,
      designation: created.jobTitle || '—',
      designationId: created.designationId ?? null,
      access: created.access,
      status: created.status,
      expiresAt: created.expiresAt ? new Date(created.expiresAt).toISOString().slice(0, 10) : '',
      createdAt: created.createdAt ? new Date(created.createdAt).toISOString().slice(0, 10) : '',
      persistence: 'API / Database',
    },
  };
}

async function revokeAdminInvitation(inviteId) {
  const numericId = Number(inviteId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid invitation ID');
  }
  const existing = await prisma.invitation.findUnique({
    where: { id: numericId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'Invitation not found');
  }
  await prisma.invitation.delete({ where: { id: numericId } });
  return { revoked: true, id: numericId };
}

// ============================================================================
// Sub-Phase 6.3 — Persistent Roles, Permissions & Privilege-Escalation Guards
// ============================================================================

const CORE_ADMIN_REQUIRED_KEYS = Object.freeze([
  permissionKey('User Management', 'View'),
  permissionKey('User Management', 'Manage Access'),
]);

function normalizePermissionsInput(permissionsInput) {
  if (permissionsInput === undefined || permissionsInput === null) return [];
  const keys = new Set();

  if (Array.isArray(permissionsInput)) {
    for (const rawKey of permissionsInput) {
      const k = String(rawKey || '').trim();
      if (!isValidPermissionKey(k)) {
        throw createHttpError(400, `Invalid permission key "${k}".`);
      }
      keys.add(k);
    }
    return Array.from(keys);
  }

  if (typeof permissionsInput === 'object') {
    for (const [mod, actions] of Object.entries(permissionsInput)) {
      if (!PERMISSION_MODULES.includes(mod)) {
        throw createHttpError(400, `Invalid permission module "${mod}".`);
      }
      if (!Array.isArray(actions)) {
        throw createHttpError(400, `Actions for module "${mod}" must be an array.`);
      }
      for (const act of actions) {
        if (!PERMISSION_ACTIONS.includes(act)) {
          throw createHttpError(400, `Invalid permission action "${act}" for module "${mod}".`);
        }
        keys.add(permissionKey(mod, act));
      }
    }
    return Array.from(keys);
  }

  throw createHttpError(400, 'Permissions payload must be an object map or an array of keys.');
}

function assertNoPrivilegeEscalation({
  callerAuth,
  targetSystemRole = null,
  targetPermissionKeys = [],
}) {
  if (!callerAuth) return;

  if (
    targetSystemRole &&
    getSystemRoleRank(targetSystemRole) > getSystemRoleRank(callerAuth.user.role)
  ) {
    throw createHttpError(
      403,
      `Privilege escalation blocked: cannot assign system role "${targetSystemRole}".`
    );
  }

  for (const key of targetPermissionKeys) {
    if (!hasPermissionKey(callerAuth, key)) {
      throw createHttpError(
        403,
        `Privilege escalation blocked: you cannot grant permission "${key}".`
      );
    }
  }
}

function assertCoreAdminLockoutSafety(roleDef, nextKeys) {
  if (roleDef.isSystem && roleDef.systemRole === 'admin') {
    const keySet = new Set(nextKeys);
    for (const requiredKey of CORE_ADMIN_REQUIRED_KEYS) {
      if (!keySet.has(requiredKey)) {
        throw createHttpError(
          400,
          `Cannot remove "${requiredKey}" from built-in system Admin role "${roleDef.name}".`
        );
      }
    }
  }
}

async function resolveUserRoleAssignment({
  customRoleId,
  requestedSystemRole,
  existingCustomRoleId = null,
  callerAuth = null,
  isNewAssignment = false,
}) {
  if (customRoleId !== undefined && customRoleId !== null && customRoleId !== '') {
    const numericRoleId = Number(customRoleId);
    if (!Number.isInteger(numericRoleId) || numericRoleId <= 0) {
      throw createHttpError(400, 'Invalid customRoleId.');
    }

    const roleDef = await prisma.roleDefinition.findUnique({
      where: { id: numericRoleId },
      include: {
        permissions: {
          include: { permission: { select: { key: true } } },
        },
      },
    });
    if (!roleDef) {
      throw createHttpError(404, 'Selected role does not exist.');
    }

    const isChangingRole = isNewAssignment || numericRoleId !== existingCustomRoleId;
    if (isChangingRole && roleDef.status !== 'Active') {
      throw createHttpError(400, `Cannot assign inactive role "${roleDef.name}".`);
    }

    const rolePermKeys = (roleDef.permissions || [])
      .map((rp) => rp.permission?.key)
      .filter(Boolean);

    assertNoPrivilegeEscalation({
      callerAuth,
      targetSystemRole: roleDef.systemRole,
      targetPermissionKeys: isChangingRole ? rolePermKeys : [],
    });

    return {
      customRoleId: roleDef.id,
      role: roleDef.systemRole,
    };
  }

  const nextSystemRole = ['user', 'hr', 'admin'].includes(requestedSystemRole)
    ? requestedSystemRole
    : 'user';

  assertNoPrivilegeEscalation({
    callerAuth,
    targetSystemRole: nextSystemRole,
  });

  // Match corresponding default RoleDefinition if present when only legacy `role` is supplied
  const fallbackRole = await prisma.roleDefinition.findFirst({
    where: { systemRole: nextSystemRole, isSystem: true, status: 'Active' },
    orderBy: { id: 'asc' },
    select: { id: true, systemRole: true },
  });

  return {
    customRoleId: fallbackRole ? fallbackRole.id : null,
    role: nextSystemRole,
  };
}

function hydrateRolePermissionsMap(rolePerms = []) {
  const map = {};
  for (const mod of PERMISSION_MODULES) {
    map[mod] = [];
  }
  for (const rp of rolePerms) {
    const p = rp.permission;
    if (!p || !map[p.module]) continue;
    if (!map[p.module].includes(p.action)) {
      map[p.module].push(p.action);
    }
  }
  return map;
}

function formatRoleDefinition(role) {
  const permissions = hydrateRolePermissionsMap(role.permissions || []);
  const totalPermCount = Object.values(permissions).reduce(
    (acc, list) => acc + list.length,
    0
  );
  const moduleCount = Object.values(permissions).filter((list) =>
    list.includes('View')
  ).length;

  return {
    id: role.id,
    code: role.code,
    name: role.name,
    systemRole: role.systemRole,
    description: role.description || '',
    isSystem: Boolean(role.isSystem),
    status: role.status || 'Active',
    permissions,
    userCount: role._count?.users ?? 0,
    totalPermCount,
    moduleCount,
    createdAt: role.createdAt ? new Date(role.createdAt).toISOString().slice(0, 10) : '',
    updatedAt: role.updatedAt ? new Date(role.updatedAt).toISOString().slice(0, 10) : '',
    persistence: 'API / Database',
  };
}

async function listAdminPermissions() {
  const permissions = await prisma.permission.findMany({
    orderBy: [{ module: 'asc' }, { action: 'asc' }],
  });
  return {
    permissions,
    modules: PERMISSION_MODULES,
    actions: PERMISSION_ACTIONS,
    persistence: 'API / Database',
  };
}

async function listAdminRoles() {
  const roles = await prisma.roleDefinition.findMany({
    include: {
      permissions: {
        include: { permission: { select: { id: true, module: true, action: true, key: true } } },
      },
      _count: { select: { users: true } },
    },
    orderBy: { id: 'asc' },
  });

  return {
    roles: roles.map(formatRoleDefinition),
    persistence: 'API / Database',
  };
}

async function resolvePermissionIdsForKeys(tx, keys) {
  if (!keys.length) return [];
  const rows = await tx.permission.findMany({
    where: { key: { in: keys } },
    select: { id: true, key: true },
  });
  const foundKeys = new Set(rows.map((r) => r.key));
  const missing = keys.filter((k) => !foundKeys.has(k));
  if (missing.length > 0) {
    throw createHttpError(
      400,
      `Permissions not seeded in database: ${missing.slice(0, 5).join(', ')}`
    );
  }
  return rows.map((r) => r.id);
}

async function createAdminRole(payload = {}, callerAuth = null) {
  const cleanName = String(payload.name || '').trim();
  const systemRole = payload.systemRole || 'user';
  const status = validateOrgStatus(payload.status);

  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Role name must be at least 2 characters.');
  }
  if (!['user', 'hr', 'admin'].includes(systemRole)) {
    throw createHttpError(400, 'systemRole must be user, hr, or admin.');
  }

  const permKeys = normalizePermissionsInput(payload.permissions);
  assertNoPrivilegeEscalation({
    callerAuth,
    targetSystemRole: systemRole,
    targetPermissionKeys: permKeys,
  });

  const existingRoles = await prisma.roleDefinition.findMany({
    select: { code: true, name: true },
  });
  const cleanCode = payload.code
    ? String(payload.code).trim().toUpperCase()
    : nextOrgCode(existingRoles.map((r) => r.code), 'ROL');

  if (existingRoles.some((r) => r.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Role code "${cleanCode}" already exists.`);
  }
  if (existingRoles.some((r) => r.name.toLowerCase() === cleanName.toLowerCase())) {
    throw createHttpError(409, `Role "${cleanName}" already exists.`);
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const permIds = await resolvePermissionIdsForKeys(tx, permKeys);
      const role = await tx.roleDefinition.create({
        data: {
          code: cleanCode,
          name: cleanName,
          systemRole,
          description: String(payload.description || '').trim(),
          isSystem: false,
          status,
        },
      });
      if (permIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permIds.map((permissionId) => ({ roleId: role.id, permissionId })),
          skipDuplicates: true,
        });
      }
      return tx.roleDefinition.findUnique({
        where: { id: role.id },
        include: {
          permissions: {
            include: { permission: { select: { id: true, module: true, action: true, key: true } } },
          },
          _count: { select: { users: true } },
        },
      });
    });

    return { role: formatRoleDefinition(created) };
  } catch (err) {
    handlePrismaOrgError(err, 'role');
  }
}

async function updateAdminRole(id, payload = {}, callerAuth = null) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid role ID.');
  }

  const existing = await prisma.roleDefinition.findUnique({
    where: { id: numericId },
    include: {
      permissions: { include: { permission: { select: { key: true } } } },
    },
  });
  if (!existing) throw createHttpError(404, 'Role not found.');

  const cleanCode =
    payload.code !== undefined ? String(payload.code).trim().toUpperCase() : existing.code;
  const cleanName =
    payload.name !== undefined ? String(payload.name).trim() : existing.name;
  const nextSystemRole =
    payload.systemRole !== undefined ? payload.systemRole : existing.systemRole;
  const nextStatus =
    payload.status !== undefined ? validateOrgStatus(payload.status) : existing.status;

  if (!cleanCode) throw createHttpError(400, 'Role code is required.');
  if (!cleanName || cleanName.length < 2) {
    throw createHttpError(400, 'Role name must be at least 2 characters.');
  }
  if (!['user', 'hr', 'admin'].includes(nextSystemRole)) {
    throw createHttpError(400, 'systemRole must be user, hr, or admin.');
  }
  if (existing.isSystem && nextSystemRole !== existing.systemRole) {
    throw createHttpError(403, 'Cannot change the systemRole mapping of a built-in core role.');
  }
  if (existing.isSystem && nextStatus !== 'Active') {
    throw createHttpError(403, 'Built-in core roles cannot be deactivated.');
  }

  const hasPermsUpdate = payload.permissions !== undefined;
  const nextPermKeys = hasPermsUpdate ? normalizePermissionsInput(payload.permissions) : null;

  assertNoPrivilegeEscalation({
    callerAuth,
    targetSystemRole: nextSystemRole !== existing.systemRole ? nextSystemRole : null,
    targetPermissionKeys: nextPermKeys || [],
  });
  if (hasPermsUpdate) {
    assertCoreAdminLockoutSafety(existing, nextPermKeys);
  }

  const otherRoles = await prisma.roleDefinition.findMany({
    where: { id: { not: numericId } },
    select: { code: true, name: true },
  });
  if (otherRoles.some((r) => r.code.toUpperCase() === cleanCode)) {
    throw createHttpError(409, `Role code "${cleanCode}" is already used.`);
  }
  if (otherRoles.some((r) => r.name.toLowerCase() === cleanName.toLowerCase())) {
    throw createHttpError(409, `Role "${cleanName}" already exists.`);
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.roleDefinition.update({
        where: { id: numericId },
        data: {
          code: cleanCode,
          name: cleanName,
          systemRole: existing.isSystem ? existing.systemRole : nextSystemRole,
          description:
            payload.description !== undefined
              ? String(payload.description).trim()
              : existing.description,
          status: existing.isSystem ? 'Active' : nextStatus,
        },
      });

      // Keep legacy User.role synchronized when a custom role's systemRole changes
      if (!existing.isSystem && nextSystemRole !== existing.systemRole) {
        await tx.user.updateMany({
          where: { customRoleId: numericId },
          data: { role: nextSystemRole },
        });
      }

      if (hasPermsUpdate) {
        const permIds = await resolvePermissionIdsForKeys(tx, nextPermKeys);
        await tx.rolePermission.deleteMany({ where: { roleId: numericId } });
        if (permIds.length > 0) {
          await tx.rolePermission.createMany({
            data: permIds.map((permissionId) => ({ roleId: numericId, permissionId })),
            skipDuplicates: true,
          });
        }
      }

      return tx.roleDefinition.findUnique({
        where: { id: numericId },
        include: {
          permissions: {
            include: { permission: { select: { id: true, module: true, action: true, key: true } } },
          },
          _count: { select: { users: true } },
        },
      });
    });

    return { role: formatRoleDefinition(updated) };
  } catch (err) {
    handlePrismaOrgError(err, 'role');
  }
}

async function updateAdminRoleStatus(id, status) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid role ID.');
  }
  const nextStatus = validateOrgStatus(status);
  const existing = await prisma.roleDefinition.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Role not found.');
  if (existing.isSystem && nextStatus !== 'Active') {
    throw createHttpError(403, 'Built-in core roles cannot be deactivated.');
  }

  const updated = await prisma.roleDefinition.update({
    where: { id: numericId },
    data: { status: nextStatus },
    include: {
      permissions: {
        include: { permission: { select: { id: true, module: true, action: true, key: true } } },
      },
      _count: { select: { users: true } },
    },
  });
  return { role: formatRoleDefinition(updated) };
}

async function updateAdminRolePermissions(id, permissions, callerAuth = null) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid role ID.');
  }
  const existing = await prisma.roleDefinition.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Role not found.');

  const permKeys = normalizePermissionsInput(permissions);
  assertNoPrivilegeEscalation({ callerAuth, targetPermissionKeys: permKeys });
  assertCoreAdminLockoutSafety(existing, permKeys);

  const updated = await prisma.$transaction(async (tx) => {
    const permIds = await resolvePermissionIdsForKeys(tx, permKeys);
    await tx.rolePermission.deleteMany({ where: { roleId: numericId } });
    if (permIds.length > 0) {
      await tx.rolePermission.createMany({
        data: permIds.map((permissionId) => ({ roleId: numericId, permissionId })),
        skipDuplicates: true,
      });
    }
    return tx.roleDefinition.findUnique({
      where: { id: numericId },
      include: {
        permissions: {
          include: { permission: { select: { id: true, module: true, action: true, key: true } } },
        },
        _count: { select: { users: true } },
      },
    });
  });

  return { role: formatRoleDefinition(updated) };
}

async function deleteAdminRole(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid role ID.');
  }
  const existing = await prisma.roleDefinition.findUnique({ where: { id: numericId } });
  if (!existing) throw createHttpError(404, 'Role not found.');
  if (existing.isSystem) {
    throw createHttpError(403, 'Built-in core roles cannot be deleted.');
  }

  const assignedCount = await prisma.user.count({ where: { customRoleId: numericId } });
  if (assignedCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete "${existing.name}" while ${assignedCount} user(s) are assigned.`
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: numericId } });
    await tx.roleDefinition.delete({ where: { id: numericId } });
  });
  return { deleted: true, id: numericId };
}

// ============================================================================
// Sub-Phase 6.5 — Append-Only Persistent Audit Log Queries
// No update/delete endpoints are exposed by design.
// ============================================================================

function formatAuditLogRow(row) {
  const status = row.status === 'failure' ? 'failure' : 'success';
  const severity =
    row.severity && VALID_AUDIT_SEVERITIES.has(row.severity)
      ? row.severity
      : classifyAuditSeverity({ module: row.module, action: row.action, status });
  return {
    id: row.id,
    actorId: row.actorId ?? null,
    actor: row.actorName || 'System',
    actorName: row.actorName || 'System',
    actorEmail: row.actorEmail || null,
    actorRole: row.actorRole || 'system',
    module: row.module || 'General',
    action: row.action || 'Updated',
    target: row.target || '—',
    entityType: row.entityType || null,
    recordId: row.recordId || '',
    description: row.description || '',
    status,
    severity,
    beforeState: row.beforeState !== null && row.beforeState !== undefined ? sanitizeAuditValue(row.beforeState) : null,
    afterState: row.afterState !== null && row.afterState !== undefined ? sanitizeAuditValue(row.afterState) : null,
    ipAddress: row.ipAddress || null,
    userAgent: row.userAgent || null,
    metadata: row.metadata !== null && row.metadata !== undefined ? sanitizeAuditValue(row.metadata) : null,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    timestamp: row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '—',
    sortTs: row.createdAt ? new Date(row.createdAt).getTime() : 0,
    persistence: 'API / Database',
  };
}

function buildAuditWhereClause(query = {}) {
  const {
    actor = '',
    module = '',
    action = '',
    entityType = '',
    status = '',
    severity = '',
    search = '',
    from = '',
    to = '',
  } = query;

  const where = {};
  if (module && module !== 'all') where.module = String(module).trim();
  if (action && action !== 'all') where.action = String(action).trim();
  if (entityType && entityType !== 'all') where.entityType = String(entityType).trim();
  if (status && status !== 'all') {
    if (status !== 'success' && status !== 'failure') {
      throw createHttpError(400, 'Invalid "status" filter. Must be success or failure.');
    }
    where.status = status;
  }
  if (severity && severity !== 'all') {
    if (!VALID_AUDIT_SEVERITIES.has(String(severity).trim())) {
      throw createHttpError(
        400,
        'Invalid "severity" filter. Must be Information, Warning, or Critical.'
      );
    }
    where.severity = String(severity).trim();
  }

  if (actor && String(actor).trim()) {
    const cleanActor = String(actor).trim();
    where.OR = [
      { actorName: { contains: cleanActor, mode: 'insensitive' } },
      { actorEmail: { contains: cleanActor, mode: 'insensitive' } },
      { actorRole: { contains: cleanActor, mode: 'insensitive' } },
    ];
  }

  if (from || to) {
    where.createdAt = {};
    let parsedFrom = null;
    let parsedTo = null;
    if (from) {
      parsedFrom = parseValidDate(from, '"from" date filter');
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(from).trim())) {
        parsedFrom.setUTCHours(0, 0, 0, 0);
      }
      where.createdAt.gte = parsedFrom;
    }
    if (to) {
      parsedTo = parseValidDate(to, '"to" date filter');
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(to).trim())) {
        parsedTo.setUTCHours(23, 59, 59, 999);
      }
      where.createdAt.lte = parsedTo;
    }
    if (parsedFrom && parsedTo && parsedFrom.getTime() > parsedTo.getTime()) {
      throw createHttpError(400, '"from" date cannot be later than "to" date.');
    }
  }

  if (search && String(search).trim()) {
    const q = String(search).trim();
    const searchClauses = [
      { actorName: { contains: q, mode: 'insensitive' } },
      { actorEmail: { contains: q, mode: 'insensitive' } },
      { actorRole: { contains: q, mode: 'insensitive' } },
      { module: { contains: q, mode: 'insensitive' } },
      { action: { contains: q, mode: 'insensitive' } },
      { target: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { recordId: { contains: q, mode: 'insensitive' } },
    ];
    if (where.OR) {
      where.AND = [{ OR: where.OR }, { OR: searchClauses }];
      delete where.OR;
    } else {
      where.OR = searchClauses;
    }
  }

  return where;
}

function escapeCsvCell(val) {
  let s = String(val ?? '');
  // Neutralize spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

async function listAdminAuditLogs(query = {}) {
  const {
    sortDir = 'desc',
    page = 1,
    pageSize = 25,
    limit = '',
  } = query;

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const rawLimit = limit !== '' && limit !== undefined ? limit : pageSize;
  const safePageSize = Math.min(100, Math.max(1, Number.parseInt(rawLimit, 10) || 25));
  const safeSort = String(sortDir).toLowerCase() === 'asc' ? 'asc' : 'desc';

  const where = buildAuditWhereClause(query);

  const [total, rows, actionRows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: safeSort }, { id: safeSort }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
    }),
    typeof prisma.auditLog.findMany === 'function'
      ? prisma.auditLog
          .findMany({
            distinct: ['action'],
            select: { action: true },
            orderBy: { action: 'asc' },
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const formatted = rows.map(formatAuditLogRow);
  const availableActions = Array.from(
    new Set(
      [...(Array.isArray(actionRows) ? actionRows : []), ...formatted]
        .map((r) => r?.action)
        .filter(Boolean)
    )
  ).sort();

  return {
    logs: formatted,
    availableActions,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
    persistence: 'API / Database',
  };
}

const MAX_AUDIT_EXPORT_ROWS = 5000;

async function exportAdminAuditLogsCsv(query = {}) {
  const safeSort = String(query.sortDir || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
  const where = buildAuditWhereClause(query);
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: safeSort }, { id: safeSort }],
    take: MAX_AUDIT_EXPORT_ROWS,
  });

  const headers = [
    'Timestamp',
    'Actor',
    'Actor Email',
    'Actor Role',
    'Module',
    'Action',
    'Severity',
    'Result',
    'Target',
    'Record ID',
    'Description',
    'IP Address',
    'Persistence',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows.map(formatAuditLogRow)) {
    lines.push(
      [
        row.createdAt || row.timestamp,
        row.actor,
        row.actorEmail || '',
        row.actorRole || '',
        row.module,
        row.action,
        row.severity,
        row.status,
        row.target,
        row.recordId || '',
        row.description,
        row.ipAddress || '',
        row.persistence,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return {
    csv: lines.join('\n'),
    rowCount: rows.length,
    truncated: rows.length >= MAX_AUDIT_EXPORT_ROWS,
  };
}

async function getAdminAuditLogById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid audit log ID');
  }
  const row = await prisma.auditLog.findUnique({ where: { id: numericId } });
  if (!row) {
    throw createHttpError(404, 'Audit log entry not found');
  }
  return { log: formatAuditLogRow(row) };
}

// ============================================================================
// Phase 7.1 — Persistent Announcements CRUD & Business Rules
// ============================================================================

const VALID_ANNOUNCEMENT_CATEGORIES = new Set(['Policy', 'Event', 'Payroll', 'General', 'Urgent']);
const VALID_ANNOUNCEMENT_PRIORITIES = new Set(['Low', 'Normal', 'High', 'Urgent']);
const VALID_ANNOUNCEMENT_STATUSES = new Set(['Draft', 'Published', 'Archived']);

const ANNOUNCEMENT_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
};

const ANNOUNCEMENT_INCLUDE = {
  createdBy: { select: ANNOUNCEMENT_USER_SELECT },
  updatedBy: { select: ANNOUNCEMENT_USER_SELECT },
};

function parseValidDate(val, label) {
  if (val === undefined || val === null || val === '') return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) {
      throw createHttpError(400, `${label} must be a valid date.`);
    }
    return val;
  }
  const raw = String(val).trim();
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoDateMatch) {
    const [, yStr, mStr, dStr] = isoDateMatch;
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      throw createHttpError(400, `${label} must be a valid calendar date.`);
    }
    return d;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw createHttpError(400, `${label} must be a valid date.`);
  }
  return d;
}

function toUtcDateKey(dateVal) {
  return new Date(dateVal).toISOString().slice(0, 10);
}

function normalizeRequiredString(value, fieldLabel) {
  if (typeof value !== 'string') {
    throw createHttpError(400, `${fieldLabel} must be a valid string.`);
  }
  return value.trim();
}

const BUILTIN_ANNOUNCEMENT_AUDIENCES = new Set(['All', 'HR', 'Employees']);

async function validateAnnouncementAudience(audience) {
  if (BUILTIN_ANNOUNCEMENT_AUDIENCES.has(audience)) return;
  if (typeof prisma.department?.findFirst === 'function') {
    const dept = await prisma.department.findFirst({
      where: { name: { equals: audience, mode: 'insensitive' } },
      select: { id: true, name: true },
    });
    if (!dept) {
      throw createHttpError(
        400,
        `Invalid audience department "${audience}". Choose All, HR, Employees, or an existing department.`
      );
    }
  }
}

function formatAnnouncementRow(row) {
  const content = row.content || '';
  const expiryKey = row.expiryDate ? new Date(row.expiryDate).toISOString().slice(0, 10) : '';
  const todayKey = new Date().toISOString().slice(0, 10);
  const isExpired = Boolean(expiryKey && expiryKey < todayKey);
  const status = row.status || 'Draft';
  return {
    id: row.id,
    title: row.title,
    content,
    detail: content, // UI alias for backward compatibility with existing AnnouncementsPage/Dashboard
    category: row.category || 'General',
    audience: row.audience || 'All',
    priority: row.priority || 'Normal',
    status,
    isExpired,
    isActive: status === 'Published' && !isExpired,
    pinned: Boolean(row.pinned),
    publishDate: row.publishDate ? new Date(row.publishDate).toISOString().slice(0, 10) : '',
    expiryDate: expiryKey,
    author: row.createdBy?.fullName || 'Admin',
    createdById: row.createdById ?? null,
    createdByName: row.createdBy?.fullName || 'Admin',
    updatedById: row.updatedById ?? null,
    updatedByName: row.updatedBy?.fullName || '',
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString().slice(0, 10) : '',
    persistence: 'API / Database',
  };
}

function validateAnnouncementTransition(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return;
  if ((currentStatus === 'Published' || currentStatus === 'Archived') && nextStatus === 'Draft') {
    throw createHttpError(
      409,
      `Cannot revert a ${currentStatus.toLowerCase()} announcement back to Draft. Archive it to preserve history.`
    );
  }
}

async function listAdminAnnouncements(query = {}) {
  const {
    search = '',
    category = '',
    audience = '',
    status = '',
    priority = '',
    pinned = '',
    page = 1,
    pageSize = 25,
  } = query;

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number.parseInt(pageSize, 10) || 25));

  const where = {};
  if (category && category !== 'all') where.category = String(category).trim();
  if (audience && audience !== 'all') where.audience = String(audience).trim();
  if (priority && priority !== 'all') where.priority = String(priority).trim();
  if (status && status !== 'all') {
    if (!VALID_ANNOUNCEMENT_STATUSES.has(status)) {
      throw createHttpError(400, 'Invalid announcement status filter.');
    }
    where.status = status;
  }
  if (pinned === 'true') where.pinned = true;
  if (pinned === 'false') where.pinned = false;

  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { content: { contains: q, mode: 'insensitive' } },
      { category: { contains: q, mode: 'insensitive' } },
      { audience: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [total, rows, totalAll, publishedCount, pinnedCount, draftsCount, archivedCount] =
    await Promise.all([
      prisma.announcement.count({ where }),
      prisma.announcement.findMany({
        where,
        include: ANNOUNCEMENT_INCLUDE,
        orderBy: [{ pinned: 'desc' }, { publishDate: 'desc' }, { id: 'desc' }],
        skip: (safePage - 1) * safePageSize,
        take: safePageSize,
      }),
      prisma.announcement.count(),
      prisma.announcement.count({ where: { status: 'Published' } }),
      prisma.announcement.count({ where: { pinned: true } }),
      prisma.announcement.count({ where: { status: 'Draft' } }),
      prisma.announcement.count({ where: { status: 'Archived' } }),
    ]);

  return {
    announcements: rows.map(formatAnnouncementRow),
    counts: {
      total: totalAll,
      published: publishedCount,
      pinned: pinnedCount,
      drafts: draftsCount,
      archived: archivedCount,
    },
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
    persistence: 'API / Database',
  };
}

async function getAdminAnnouncementById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid announcement ID.');
  }
  const row = await prisma.announcement.findUnique({
    where: { id: numericId },
    include: ANNOUNCEMENT_INCLUDE,
  });
  if (!row) {
    throw createHttpError(404, 'Announcement not found.');
  }
  return { announcement: formatAnnouncementRow(row) };
}

async function createAdminAnnouncement(payload = {}, actorUserId) {
  if (!actorUserId) {
    throw createHttpError(401, 'Authentication required.');
  }

  // Explicit field whitelist — never trust client-supplied createdById/updatedById/id
  const title = payload.title === undefined ? '' : normalizeRequiredString(payload.title, 'Title');
  const rawContent = payload.content !== undefined ? payload.content : payload.detail;
  const content = rawContent === undefined ? '' : normalizeRequiredString(rawContent, 'Message');
  const category =
    payload.category === undefined ? 'General' : normalizeRequiredString(payload.category, 'Category');
  const audience =
    payload.audience === undefined
      ? 'All'
      : normalizeRequiredString(payload.audience, 'Audience') || 'All';
  const priority =
    payload.priority === undefined ? 'Normal' : normalizeRequiredString(payload.priority, 'Priority');
  const status =
    payload.status === undefined ? 'Draft' : normalizeRequiredString(payload.status, 'Status');
  const pinned = Boolean(payload.pinned);
  const publishDate = parseValidDate(payload.publishDate, 'Publish date') || parseValidDate(new Date().toISOString().slice(0, 10), 'Publish date');
  const expiryDate = parseValidDate(payload.expiryDate, 'Expiry date');

  if (title.length < 3 || title.length > 160) {
    throw createHttpError(400, 'Title must be between 3 and 160 characters.');
  }
  if (content.length < 10 || content.length > 5000) {
    throw createHttpError(400, 'Message must be between 10 and 5000 characters.');
  }
  if (audience.length > 100) {
    throw createHttpError(400, 'Audience must not exceed 100 characters.');
  }
  if (!VALID_ANNOUNCEMENT_CATEGORIES.has(category)) {
    throw createHttpError(400, 'Invalid announcement category.');
  }
  if (!VALID_ANNOUNCEMENT_PRIORITIES.has(priority)) {
    throw createHttpError(400, 'Invalid announcement priority.');
  }
  if (!VALID_ANNOUNCEMENT_STATUSES.has(status)) {
    throw createHttpError(400, 'Invalid announcement status.');
  }
  if (expiryDate && toUtcDateKey(expiryDate) < toUtcDateKey(publishDate)) {
    throw createHttpError(400, 'Expiry date cannot be earlier than publish date.');
  }
  await validateAnnouncementAudience(audience);

  const created = await prisma.announcement.create({
    data: {
      title,
      content,
      category,
      audience,
      priority,
      status,
      pinned,
      publishDate,
      expiryDate,
      createdById: Number(actorUserId),
      updatedById: Number(actorUserId),
    },
    include: ANNOUNCEMENT_INCLUDE,
  });

  return { announcement: formatAnnouncementRow(created) };
}

async function updateAdminAnnouncement(id, payload = {}, actorUserId) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid announcement ID.');
  }
  if (!actorUserId) {
    throw createHttpError(401, 'Authentication required.');
  }

  const existing = await prisma.announcement.findUnique({
    where: { id: numericId },
    include: ANNOUNCEMENT_INCLUDE,
  });
  if (!existing) {
    throw createHttpError(404, 'Announcement not found.');
  }

  const nextTitle =
    payload.title !== undefined
      ? normalizeRequiredString(payload.title, 'Title')
      : existing.title;
  const nextContent =
    payload.content !== undefined || payload.detail !== undefined
      ? normalizeRequiredString(payload.content !== undefined ? payload.content : payload.detail, 'Message')
      : existing.content;
  const nextCategory =
    payload.category !== undefined
      ? normalizeRequiredString(payload.category, 'Category')
      : existing.category;
  const nextAudience =
    payload.audience !== undefined
      ? normalizeRequiredString(payload.audience, 'Audience') || 'All'
      : existing.audience;
  const nextPriority =
    payload.priority !== undefined
      ? normalizeRequiredString(payload.priority, 'Priority')
      : existing.priority;
  const nextStatus =
    payload.status !== undefined
      ? normalizeRequiredString(payload.status, 'Status')
      : existing.status;
  const nextPinned = payload.pinned !== undefined ? Boolean(payload.pinned) : existing.pinned;
  const nextPublishDate =
    payload.publishDate !== undefined
      ? parseValidDate(payload.publishDate, 'Publish date') || existing.publishDate
      : existing.publishDate;
  const nextExpiryDate =
    payload.expiryDate !== undefined
      ? payload.expiryDate === '' || payload.expiryDate === null
        ? null
        : parseValidDate(payload.expiryDate, 'Expiry date')
      : existing.expiryDate;

  if (nextTitle.length < 3 || nextTitle.length > 160) {
    throw createHttpError(400, 'Title must be between 3 and 160 characters.');
  }
  if (nextContent.length < 10 || nextContent.length > 5000) {
    throw createHttpError(400, 'Message must be between 10 and 5000 characters.');
  }
  if (nextAudience.length > 100) {
    throw createHttpError(400, 'Audience must not exceed 100 characters.');
  }
  if (!VALID_ANNOUNCEMENT_CATEGORIES.has(nextCategory)) {
    throw createHttpError(400, 'Invalid announcement category.');
  }
  if (!VALID_ANNOUNCEMENT_PRIORITIES.has(nextPriority)) {
    throw createHttpError(400, 'Invalid announcement priority.');
  }
  if (!VALID_ANNOUNCEMENT_STATUSES.has(nextStatus)) {
    throw createHttpError(400, 'Invalid announcement status.');
  }
  validateAnnouncementTransition(existing.status, nextStatus);
  if (nextExpiryDate && toUtcDateKey(nextExpiryDate) < toUtcDateKey(nextPublishDate)) {
    throw createHttpError(400, 'Expiry date cannot be earlier than publish date.');
  }
  if (payload.audience !== undefined) {
    await validateAnnouncementAudience(nextAudience);
  }

  const updated = await prisma.announcement.update({
    where: { id: numericId },
    data: {
      title: nextTitle,
      content: nextContent,
      category: nextCategory,
      audience: nextAudience,
      priority: nextPriority,
      status: nextStatus,
      pinned: nextPinned,
      publishDate: nextPublishDate,
      expiryDate: nextExpiryDate,
      updatedById: Number(actorUserId),
    },
    include: ANNOUNCEMENT_INCLUDE,
  });

  return {
    before: formatAnnouncementRow(existing),
    announcement: formatAnnouncementRow(updated),
  };
}

async function publishAdminAnnouncement(id, actorUserId) {
  return updateAdminAnnouncement(id, { status: 'Published' }, actorUserId);
}

async function archiveAdminAnnouncement(id, actorUserId) {
  return updateAdminAnnouncement(id, { status: 'Archived' }, actorUserId);
}

async function togglePinAdminAnnouncement(id, actorUserId, pinnedOverride = undefined) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid announcement ID.');
  }
  if (!actorUserId) {
    throw createHttpError(401, 'Authentication required.');
  }
  const existing = await prisma.announcement.findUnique({
    where: { id: numericId },
    include: ANNOUNCEMENT_INCLUDE,
  });
  if (!existing) {
    throw createHttpError(404, 'Announcement not found.');
  }
  const nextPinned =
    pinnedOverride !== undefined ? Boolean(pinnedOverride) : !existing.pinned;
  const updated = await prisma.announcement.update({
    where: { id: numericId },
    data: {
      pinned: nextPinned,
      updatedById: Number(actorUserId),
    },
    include: ANNOUNCEMENT_INCLUDE,
  });
  return {
    before: formatAnnouncementRow(existing),
    announcement: formatAnnouncementRow(updated),
  };
}

async function deleteAdminAnnouncement(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, 'Invalid announcement ID.');
  }
  const existing = await prisma.announcement.findUnique({
    where: { id: numericId },
    include: ANNOUNCEMENT_INCLUDE,
  });
  if (!existing) {
    throw createHttpError(404, 'Announcement not found.');
  }
  if (existing.status !== 'Draft') {
    throw createHttpError(
      409,
      'Only Draft announcements can be deleted. Archive published announcements to preserve history.'
    );
  }
  await prisma.announcement.delete({ where: { id: numericId } });
  return { deleted: true, id: numericId, before: formatAnnouncementRow(existing) };
}

module.exports = {
  getAllProjects,
  updateMilestoneStatus,
  getCompanyFinanceSummary,
  getAttendanceViewLogs,
  listAdminAuditLogs,
  exportAdminAuditLogsCsv,
  escapeCsvCell,
  getAdminAuditLogById,
  listAdminAnnouncements,
  getAdminAnnouncementById,
  createAdminAnnouncement,
  updateAdminAnnouncement,
  publishAdminAnnouncement,
  archiveAdminAnnouncement,
  togglePinAdminAnnouncement,
  deleteAdminAnnouncement,
  getDashboardSummary,
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  removeEmployee,
  getAttendanceMonitoring,
  getEmployeeAttendanceHistory,
  listAdminLeaves,
  reviewAdminLeave,
  updateAdminLeaveDetails,
  getAdminLeaveBalances,
  getAdminPayrollSummary,
  listAdminPayments,
  updateAdminPaymentStatus,
  getReportsOverview,
  getReportsDepartmentBreakdown,
  listAdminDepartments,
  createAdminDepartment,
  updateAdminDepartment,
  updateAdminDepartmentStatus,
  deleteAdminDepartment,
  renameAdminDepartment,
  listAdminDesignations,
  createAdminDesignation,
  updateAdminDesignation,
  updateAdminDesignationStatus,
  deleteAdminDesignation,
  renameAdminDesignation,
  listAdminUsers,
  listAdminRoles,
  createAdminRole,
  updateAdminRole,
  updateAdminRoleStatus,
  updateAdminRolePermissions,
  deleteAdminRole,
  listAdminPermissions,
  requestAdminUserPasswordReset,
  listAdminUserSessions,
  revokeAdminSession,
  revokeAllAdminUserSessions,
  listAdminInvitations,
  createAdminInvitation,
  revokeAdminInvitation,
};
