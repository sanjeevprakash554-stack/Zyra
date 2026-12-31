const fs = require('fs');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const { calculateGrossSalary, calculatePayableDays } = require('../../utils/payroll');
const {
  validateUploadedDocument,
  saveDocumentBuffer,
  resolveSafeStoragePath,
  deleteStoredDocument,
} = require('../../utils/fileStorage');

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const SAFE_USER_MINI = {
  id: true,
  fullName: true,
  email: true,
};

const VALID_TIMEZONES = new Set([
  'Asia/Kolkata',
  'UTC',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
]);
const VALID_INDUSTRIES = new Set([
  'Information Technology',
  'Financial Services',
  'Healthcare',
  'Manufacturing',
  'Retail & E-Commerce',
  'Education',
  'Consulting',
  'Other',
]);
const VALID_TEAM_SIZES = new Set(['1–20', '21–50', '51–200', '201–500', '500+']);
const VALID_WEEKDAYS = new Set(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
const VALID_SESSION_TIMEOUTS = new Set([15, 30, 60, 120, 240]);

const DEFAULT_SYSTEM_SETTINGS = Object.freeze({
  key: 'default',
  organizationName: ENV.APP_NAME || 'Zyra',
  industry: 'Information Technology',
  teamSize: '1–20',
  supportEmail: `support@${(ENV.APP_NAME || 'zyra').toLowerCase()}.demo`,
  address: 'Chennai, Tamil Nadu, India',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  workingDaysPerMonth: ENV.WORKING_DAYS_PER_MONTH || 26,
  workingHoursPerDay: 8,
  shiftStart: '09:00',
  shiftEnd: '18:00',
  lateGraceMinutes: 15,
  weeklyOffDays: ['Sun'],
  casualLeaveQuota: 8,
  medicalLeaveQuota: 6,
  annualLeaveQuota: 12,
  leaveApprovalRequired: true,
  payCycleDay: 30,
  reimbursementApprovalRequired: true,
  announcementNotifications: true,
  payrollNotifications: true,
  leaveDecisionNotifications: true,
  sessionTimeoutMinutes: 60,
  mandatoryAttendanceAudit: true,
});

function isValidTimeHHMM(str) {
  return typeof str === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(str.trim());
}

function parseStrictDate(val, label) {
  if (val === undefined || val === null || val === '') return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) throw createHttpError(400, `${label} must be a valid date.`);
    return val;
  }
  const raw = String(val).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) {
    const [, ys, ms, ds] = match;
    const y = Number(ys);
    const m = Number(ms);
    const d = Number(ds);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      throw createHttpError(400, `${label} must be a valid calendar date.`);
    }
    return dt;
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) throw createHttpError(400, `${label} must be a valid date.`);
  return dt;
}

function parsePositiveId(id, label = 'ID') {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError(400, `Invalid ${label}.`);
  }
  return numericId;
}

// ============================================================================
// 1. System Settings (Singleton keyed by 'default')
// ============================================================================

function formatSystemSettings(row) {
  const src = row || DEFAULT_SYSTEM_SETTINGS;
  return {
    id: row?.id ?? null,
    key: 'default',
    organizationName: src.organizationName || DEFAULT_SYSTEM_SETTINGS.organizationName,
    industry: src.industry || DEFAULT_SYSTEM_SETTINGS.industry,
    teamSize: src.teamSize || DEFAULT_SYSTEM_SETTINGS.teamSize,
    supportEmail: src.supportEmail || DEFAULT_SYSTEM_SETTINGS.supportEmail,
    address: src.address ?? '',
    timezone: src.timezone || 'Asia/Kolkata',
    currency: 'INR', // Strictly locked to INR to match payroll formatting utilities
    workingDaysPerMonth: Number(src.workingDaysPerMonth ?? 26),
    workingHoursPerDay: Number(src.workingHoursPerDay ?? 8),
    shiftStart: src.shiftStart || '09:00',
    shiftEnd: src.shiftEnd || '18:00',
    lateGraceMinutes: Number(src.lateGraceMinutes ?? 15),
    weeklyOffDays:
      Array.isArray(src.weeklyOffDays) && src.weeklyOffDays.length > 0
        ? src.weeklyOffDays
        : ['Sun'],
    casualLeaveQuota: Number(src.casualLeaveQuota ?? 8),
    medicalLeaveQuota: Number(src.medicalLeaveQuota ?? 6),
    annualLeaveQuota: Number(src.annualLeaveQuota ?? 12),
    leaveApprovalRequired: src.leaveApprovalRequired !== false,
    payCycleDay: Number(src.payCycleDay ?? 30),
    reimbursementApprovalRequired: src.reimbursementApprovalRequired !== false,
    announcementNotifications: src.announcementNotifications !== false,
    payrollNotifications: src.payrollNotifications !== false,
    leaveDecisionNotifications: src.leaveDecisionNotifications !== false,
    sessionTimeoutMinutes: Number(src.sessionTimeoutMinutes ?? 60),
    mandatoryAttendanceAudit: true, // Security invariant: strictly locked ON
    updatedById: row?.updatedById ?? null,
    updatedByName: row?.updatedBy?.fullName || '',
    updatedAt: row?.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    persistence: 'API / Database',
  };
}

function parseStrictFiniteNumber(value, fieldLabel) {
  if (value === '' || value === null || typeof value === 'boolean') {
    throw createHttpError(400, `${fieldLabel} must be a valid number.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw createHttpError(400, `${fieldLabel} must be a valid number.`);
  }
  return num;
}

function parseStrictBoolean(value, fieldLabel) {
  if (typeof value !== 'boolean') {
    throw createHttpError(400, `${fieldLabel} must be a boolean value.`);
  }
  return value;
}

const SETTING_FIELD_CATEGORIES = {
  organizationName: 'Organisation Profile',
  industry: 'Organisation Profile',
  teamSize: 'Organisation Profile',
  supportEmail: 'Organisation Profile',
  address: 'Organisation Profile',
  timezone: 'Organisation Profile',
  workingDaysPerMonth: 'Work & Attendance',
  workingHoursPerDay: 'Work & Attendance',
  shiftStart: 'Work & Attendance',
  shiftEnd: 'Work & Attendance',
  lateGraceMinutes: 'Work & Attendance',
  weeklyOffDays: 'Work & Attendance',
  casualLeaveQuota: 'Leave Policies',
  medicalLeaveQuota: 'Leave Policies',
  annualLeaveQuota: 'Leave Policies',
  leaveApprovalRequired: 'Leave Policies',
  payCycleDay: 'Payroll & Notifications',
  reimbursementApprovalRequired: 'Payroll & Notifications',
  announcementNotifications: 'Payroll & Notifications',
  payrollNotifications: 'Payroll & Notifications',
  leaveDecisionNotifications: 'Payroll & Notifications',
  sessionTimeoutMinutes: 'Security & Audit',
};

function computeSystemSettingChanges(before = {}, after = {}) {
  const changedFields = [];
  const categoriesSet = new Set();
  for (const [key, category] of Object.entries(SETTING_FIELD_CATEGORIES)) {
    const a = Array.isArray(before[key]) ? before[key].join(',') : before[key];
    const b = Array.isArray(after[key]) ? after[key].join(',') : after[key];
    if (String(a ?? '') !== String(b ?? '')) {
      changedFields.push(key);
      categoriesSet.add(category);
    }
  }
  return {
    changedFields,
    changedCategories: Array.from(categoriesSet),
  };
}

function validateSystemSettingsPayload(payload = {}, existing = DEFAULT_SYSTEM_SETTINGS) {
  const next = {
    organizationName:
      payload.organizationName !== undefined
        ? typeof payload.organizationName === 'string'
          ? payload.organizationName.trim()
          : null
        : existing.organizationName,
    industry:
      payload.industry !== undefined ? String(payload.industry ?? '').trim() : existing.industry,
    teamSize:
      payload.teamSize !== undefined ? String(payload.teamSize ?? '').trim() : existing.teamSize,
    supportEmail:
      payload.supportEmail !== undefined
        ? typeof payload.supportEmail === 'string'
          ? payload.supportEmail.trim().toLowerCase()
          : null
        : existing.supportEmail,
    address:
      payload.address !== undefined
        ? String(payload.address ?? '').trim().slice(0, 300)
        : existing.address || '',
    timezone:
      payload.timezone !== undefined ? String(payload.timezone ?? '').trim() : existing.timezone,
    currency: 'INR', // Locked invariant
    workingDaysPerMonth:
      payload.workingDaysPerMonth !== undefined
        ? parseStrictFiniteNumber(payload.workingDaysPerMonth, 'Working days per month')
        : Number(existing.workingDaysPerMonth),
    workingHoursPerDay:
      payload.workingHoursPerDay !== undefined
        ? parseStrictFiniteNumber(payload.workingHoursPerDay, 'Working hours per day')
        : Number(existing.workingHoursPerDay),
    shiftStart:
      payload.shiftStart !== undefined
        ? String(payload.shiftStart ?? '').trim()
        : existing.shiftStart,
    shiftEnd:
      payload.shiftEnd !== undefined ? String(payload.shiftEnd ?? '').trim() : existing.shiftEnd,
    lateGraceMinutes:
      payload.lateGraceMinutes !== undefined
        ? parseStrictFiniteNumber(payload.lateGraceMinutes, 'Late arrival grace minutes')
        : Number(existing.lateGraceMinutes),
    weeklyOffDays:
      payload.weeklyOffDays !== undefined ? payload.weeklyOffDays : existing.weeklyOffDays,
    casualLeaveQuota:
      payload.casualLeaveQuota !== undefined
        ? parseStrictFiniteNumber(payload.casualLeaveQuota, 'Casual leave quota')
        : Number(existing.casualLeaveQuota),
    medicalLeaveQuota:
      payload.medicalLeaveQuota !== undefined
        ? parseStrictFiniteNumber(payload.medicalLeaveQuota, 'Medical leave quota')
        : Number(existing.medicalLeaveQuota),
    annualLeaveQuota:
      payload.annualLeaveQuota !== undefined
        ? parseStrictFiniteNumber(payload.annualLeaveQuota, 'Annual leave quota')
        : Number(existing.annualLeaveQuota),
    leaveApprovalRequired:
      payload.leaveApprovalRequired !== undefined
        ? parseStrictBoolean(payload.leaveApprovalRequired, 'Leave approval required')
        : Boolean(existing.leaveApprovalRequired),
    payCycleDay:
      payload.payCycleDay !== undefined
        ? parseStrictFiniteNumber(payload.payCycleDay, 'Pay cycle day')
        : Number(existing.payCycleDay),
    reimbursementApprovalRequired:
      payload.reimbursementApprovalRequired !== undefined
        ? parseStrictBoolean(payload.reimbursementApprovalRequired, 'Reimbursement approval required')
        : Boolean(existing.reimbursementApprovalRequired),
    announcementNotifications:
      payload.announcementNotifications !== undefined
        ? parseStrictBoolean(payload.announcementNotifications, 'Announcement notifications')
        : Boolean(existing.announcementNotifications),
    payrollNotifications:
      payload.payrollNotifications !== undefined
        ? parseStrictBoolean(payload.payrollNotifications, 'Payroll notifications')
        : Boolean(existing.payrollNotifications),
    leaveDecisionNotifications:
      payload.leaveDecisionNotifications !== undefined
        ? parseStrictBoolean(payload.leaveDecisionNotifications, 'Leave decision notifications')
        : Boolean(existing.leaveDecisionNotifications),
    sessionTimeoutMinutes:
      payload.sessionTimeoutMinutes !== undefined
        ? parseStrictFiniteNumber(payload.sessionTimeoutMinutes, 'Session timeout')
        : Number(existing.sessionTimeoutMinutes),
    mandatoryAttendanceAudit: true, // Strictly locked ON — ignore client false attempts
  };

  if (!next.organizationName || next.organizationName.length < 2 || next.organizationName.length > 120) {
    throw createHttpError(400, 'Organisation name must be between 2 and 120 characters.');
  }
  if (!VALID_INDUSTRIES.has(next.industry)) {
    throw createHttpError(400, 'Invalid industry selection.');
  }
  if (!VALID_TEAM_SIZES.has(next.teamSize)) {
    throw createHttpError(400, 'Invalid team size selection.');
  }
  if (!next.supportEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.supportEmail)) {
    throw createHttpError(400, 'A valid support email address is required.');
  }
  if (!VALID_TIMEZONES.has(next.timezone)) {
    throw createHttpError(400, 'Invalid timezone selection.');
  }
  if (
    !Number.isInteger(next.workingDaysPerMonth) ||
    next.workingDaysPerMonth < 1 ||
    next.workingDaysPerMonth > 31
  ) {
    throw createHttpError(400, 'Working days per month must be an integer between 1 and 31.');
  }
  if (
    Number.isNaN(next.workingHoursPerDay) ||
    next.workingHoursPerDay < 1 ||
    next.workingHoursPerDay > 16
  ) {
    throw createHttpError(400, 'Working hours per day must be between 1 and 16.');
  }
  if (!isValidTimeHHMM(next.shiftStart) || !isValidTimeHHMM(next.shiftEnd)) {
    throw createHttpError(400, 'Shift start and end times must use HH:MM (24-hour) format.');
  }
  if (next.shiftEnd <= next.shiftStart) {
    throw createHttpError(400, 'Shift end time must be later than shift start time.');
  }
  if (
    !Number.isInteger(next.lateGraceMinutes) ||
    next.lateGraceMinutes < 0 ||
    next.lateGraceMinutes > 120
  ) {
    throw createHttpError(400, 'Late arrival grace minutes must be between 0 and 120.');
  }
  if (!Array.isArray(next.weeklyOffDays) || next.weeklyOffDays.length === 0) {
    throw createHttpError(400, 'Select at least one weekly off day.');
  }
  const uniqueDays = Array.from(new Set(next.weeklyOffDays.map((d) => String(d).trim())));
  if (uniqueDays.some((d) => !VALID_WEEKDAYS.has(d))) {
    throw createHttpError(400, 'Invalid weekday in weekly off days.');
  }
  next.weeklyOffDays = uniqueDays;

  for (const [field, label] of [
    ['casualLeaveQuota', 'Casual leave quota'],
    ['medicalLeaveQuota', 'Medical leave quota'],
    ['annualLeaveQuota', 'Annual leave quota'],
  ]) {
    if (!Number.isInteger(next[field]) || next[field] < 0 || next[field] > 365) {
      throw createHttpError(400, `${label} must be an integer between 0 and 365.`);
    }
  }
  if (!Number.isInteger(next.payCycleDay) || next.payCycleDay < 1 || next.payCycleDay > 31) {
    throw createHttpError(400, 'Pay cycle day must be an integer between 1 and 31.');
  }
  if (!VALID_SESSION_TIMEOUTS.has(next.sessionTimeoutMinutes)) {
    throw createHttpError(400, 'Session timeout must be one of: 15, 30, 60, 120, 240 minutes.');
  }

  return next;
}

async function getAdminSystemSettings() {
  const row = await prisma.systemSetting.findUnique({
    where: { key: 'default' },
    include: { updatedBy: { select: SAFE_USER_MINI } },
  });
  return {
    settings: formatSystemSettings(row),
    isDefault: !row,
  };
}

async function updateAdminSystemSettings(payload = {}, actorUserId) {
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const existing = await prisma.systemSetting.findUnique({
    where: { key: 'default' },
    include: { updatedBy: { select: SAFE_USER_MINI } },
  });
  const validated = validateSystemSettingsPayload(payload, existing || DEFAULT_SYSTEM_SETTINGS);

  const saved = await prisma.systemSetting.upsert({
    where: { key: 'default' },
    update: {
      ...validated,
      updatedById: Number(actorUserId),
    },
    create: {
      key: 'default',
      ...validated,
      updatedById: Number(actorUserId),
    },
    include: { updatedBy: { select: SAFE_USER_MINI } },
  });

  return {
    before: formatSystemSettings(existing),
    settings: formatSystemSettings(saved),
    ...computeSystemSettingChanges(formatSystemSettings(existing), formatSystemSettings(saved)),
  };
}

async function resetAdminSystemSettings(actorUserId) {
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const existing = await prisma.systemSetting.findUnique({
    where: { key: 'default' },
    include: { updatedBy: { select: SAFE_USER_MINI } },
  });

  const saved = await prisma.systemSetting.upsert({
    where: { key: 'default' },
    update: {
      ...DEFAULT_SYSTEM_SETTINGS,
      key: undefined,
      mandatoryAttendanceAudit: true,
      currency: 'INR',
      updatedById: Number(actorUserId),
    },
    create: {
      ...DEFAULT_SYSTEM_SETTINGS,
      mandatoryAttendanceAudit: true,
      currency: 'INR',
      updatedById: Number(actorUserId),
    },
    include: { updatedBy: { select: SAFE_USER_MINI } },
  });

  return {
    before: formatSystemSettings(existing),
    settings: formatSystemSettings(saved),
    ...computeSystemSettingChanges(formatSystemSettings(existing), formatSystemSettings(saved)),
  };
}

// ============================================================================
// 2. Expense Management
// ============================================================================

const VALID_EXPENSE_CATEGORIES = new Set([
  'Infrastructure',
  'Operations',
  'Software',
  'Travel',
  'Office Supplies',
  'Marketing',
  'Training',
  'Legal',
  'Other',
]);
const VALID_EXPENSE_STATUSES = new Set(['Draft', 'Pending', 'Approved', 'Rejected', 'Paid']);

const EXPENSE_INCLUDE = {
  submittedBy: { select: SAFE_USER_MINI },
  approvedBy: { select: SAFE_USER_MINI },
  project: { select: { id: true, name: true } },
};

function formatExpenseRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    category: row.category || 'Operations',
    vendor: row.vendor || '',
    amount: Number(row.amount || 0),
    date: row.expenseDate ? new Date(row.expenseDate).toISOString().slice(0, 10) : '',
    expenseDate: row.expenseDate ? new Date(row.expenseDate).toISOString().slice(0, 10) : '',
    status: row.status,
    submittedById: row.submittedById ?? null,
    submittedByName: row.submittedBy?.fullName || 'Admin',
    projectId: row.projectId ?? null,
    projectName: row.project?.name || '',
    documentRef: row.documentRef || '',
    approvedById: row.approvedById ?? null,
    approvedByName: row.approvedBy?.fullName || '',
    approvedAt: row.approvedAt ? new Date(row.approvedAt).toISOString() : null,
    rejectionReason: row.rejectionReason || '',
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    persistence: 'API / Database',
  };
}

async function listAdminExpenses(query = {}) {
  const { search = '', category = '', status = '', projectId = '', page = 1, pageSize = 50 } = query;
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number.parseInt(pageSize, 10) || 50));

  const where = {};
  if (category && category !== 'all') where.category = String(category).trim();
  if (status && status !== 'all') {
    if (!VALID_EXPENSE_STATUSES.has(status)) {
      throw createHttpError(400, 'Invalid expense status filter.');
    }
    where.status = status;
  }
  if (projectId && projectId !== 'all') {
    where.projectId = parsePositiveId(projectId, 'project ID');
  }
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { vendor: { contains: q, mode: 'insensitive' } },
      { category: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [total, rows, allExpenses] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where,
      include: EXPENSE_INCLUDE,
      orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
    }),
    prisma.expense.findMany({ select: { amount: true, status: true } }),
  ]);

  const summary = {
    totalAmount: allExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0),
    paidAmount: allExpenses
      .filter((e) => e.status === 'Paid')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0),
    approvedAmount: allExpenses
      .filter((e) => e.status === 'Approved')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0),
    pendingAmount: allExpenses
      .filter((e) => e.status === 'Pending')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0),
    pendingCount: allExpenses.filter((e) => e.status === 'Pending').length,
    draftCount: allExpenses.filter((e) => e.status === 'Draft').length,
    rejectedCount: allExpenses.filter((e) => e.status === 'Rejected').length,
    totalCount: allExpenses.length,
  };

  return {
    expenses: rows.map(formatExpenseRow),
    summary,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
    persistence: 'API / Database',
  };
}

async function getAdminExpenseById(id) {
  const numericId = parsePositiveId(id, 'expense ID');
  const row = await prisma.expense.findUnique({ where: { id: numericId }, include: EXPENSE_INCLUDE });
  if (!row) throw createHttpError(404, 'Expense not found.');
  return { expense: formatExpenseRow(row) };
}

async function createAdminExpense(payload = {}, actorUserId) {
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const category = payload.category ? String(payload.category).trim() : 'Operations';
  const vendor = typeof payload.vendor === 'string' ? payload.vendor.trim() : '';
  const amount = Number(payload.amount);
  const expenseDate =
    parseStrictDate(payload.expenseDate ?? payload.date, 'Expense date') || new Date();
  const requestedStatus = payload.status ? String(payload.status).trim() : 'Pending';
  const documentRef =
    payload.documentRef !== undefined && payload.documentRef !== null
      ? String(payload.documentRef).trim().slice(0, 200) || null
      : null;

  if (title.length < 2 || title.length > 160) {
    throw createHttpError(400, 'Expense title must be between 2 and 160 characters.');
  }
  if (!VALID_EXPENSE_CATEGORIES.has(category)) {
    throw createHttpError(400, 'Invalid expense category.');
  }
  if (Number.isNaN(amount) || amount <= 0) {
    throw createHttpError(400, 'Expense amount must be a positive number.');
  }
  if (!['Draft', 'Pending'].includes(requestedStatus)) {
    throw createHttpError(400, 'New expenses must start as Draft or Pending.');
  }

  let projectId = null;
  if (payload.projectId !== undefined && payload.projectId !== null && payload.projectId !== '') {
    projectId = parsePositiveId(payload.projectId, 'project ID');
    const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!proj) throw createHttpError(404, 'Referenced project not found.');
  }

  const created = await prisma.expense.create({
    data: {
      title,
      description: description.slice(0, 2000),
      category,
      vendor: vendor.slice(0, 160),
      amount: Math.round(amount * 100) / 100,
      expenseDate,
      status: requestedStatus,
      submittedById: Number(actorUserId), // Server-derived — never trust client
      projectId,
      documentRef,
    },
    include: EXPENSE_INCLUDE,
  });

  return { expense: formatExpenseRow(created) };
}

async function updateAdminExpense(id, payload = {}) {
  const numericId = parsePositiveId(id, 'expense ID');
  const existing = await prisma.expense.findUnique({ where: { id: numericId }, include: EXPENSE_INCLUDE });
  if (!existing) throw createHttpError(404, 'Expense not found.');
  if (!['Draft', 'Pending'].includes(existing.status)) {
    throw createHttpError(409, `Cannot edit an expense with status "${existing.status}".`);
  }

  const title =
    payload.title !== undefined
      ? typeof payload.title === 'string'
        ? payload.title.trim()
        : ''
      : existing.title;
  const description =
    payload.description !== undefined
      ? String(payload.description ?? '').trim().slice(0, 2000)
      : existing.description;
  const category =
    payload.category !== undefined ? String(payload.category ?? '').trim() : existing.category;
  const vendor =
    payload.vendor !== undefined ? String(payload.vendor ?? '').trim().slice(0, 160) : existing.vendor;
  const amount = payload.amount !== undefined ? Number(payload.amount) : Number(existing.amount);
  const expenseDate =
    payload.expenseDate !== undefined || payload.date !== undefined
      ? parseStrictDate(payload.expenseDate ?? payload.date, 'Expense date') || existing.expenseDate
      : existing.expenseDate;
  const documentRef =
    payload.documentRef !== undefined
      ? String(payload.documentRef ?? '').trim().slice(0, 200) || null
      : existing.documentRef;

  if (title.length < 2 || title.length > 160) {
    throw createHttpError(400, 'Expense title must be between 2 and 160 characters.');
  }
  if (!VALID_EXPENSE_CATEGORIES.has(category)) {
    throw createHttpError(400, 'Invalid expense category.');
  }
  if (Number.isNaN(amount) || amount <= 0) {
    throw createHttpError(400, 'Expense amount must be a positive number.');
  }

  let projectId = existing.projectId;
  if (payload.projectId !== undefined) {
    if (payload.projectId === null || payload.projectId === '') {
      projectId = null;
    } else {
      projectId = parsePositiveId(payload.projectId, 'project ID');
      const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
      if (!proj) throw createHttpError(404, 'Referenced project not found.');
    }
  }

  const updated = await prisma.expense.update({
    where: { id: numericId },
    data: {
      title,
      description,
      category,
      vendor,
      amount: Math.round(amount * 100) / 100,
      expenseDate,
      projectId,
      documentRef,
    },
    include: EXPENSE_INCLUDE,
  });

  return {
    before: formatExpenseRow(existing),
    expense: formatExpenseRow(updated),
  };
}

async function transitionExpenseStatus(id, nextStatus, actorUserId, reason = '') {
  const numericId = parsePositiveId(id, 'expense ID');
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const existing = await prisma.expense.findUnique({ where: { id: numericId }, include: EXPENSE_INCLUDE });
  if (!existing) throw createHttpError(404, 'Expense not found.');

  const allowed = {
    Pending: ['Draft'],
    Approved: ['Pending'],
    Rejected: ['Pending'],
    Paid: ['Approved'],
  };
  if (!allowed[nextStatus] || !allowed[nextStatus].includes(existing.status)) {
    throw createHttpError(
      409,
      `Invalid expense transition from "${existing.status}" to "${nextStatus}".`
    );
  }
  const cleanReason = String(reason || '').trim();
  if (nextStatus === 'Rejected' && !cleanReason) {
    throw createHttpError(400, 'A rejection reason is required when rejecting an expense.');
  }

  const data = { status: nextStatus };
  if (nextStatus === 'Approved' || nextStatus === 'Rejected') {
    data.approvedById = Number(actorUserId);
    data.approvedAt = new Date();
    data.rejectionReason = nextStatus === 'Rejected' ? cleanReason.slice(0, 500) : null;
  }

  const updated = await prisma.expense.update({
    where: { id: numericId },
    data,
    include: EXPENSE_INCLUDE,
  });
  return {
    before: formatExpenseRow(existing),
    expense: formatExpenseRow(updated),
  };
}

// ============================================================================
// 3. Payroll Runs & Employee-Level Breakdowns
// ============================================================================

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const VALID_PAYROLL_RUN_STATUSES = new Set([
  'Draft',
  'Processing',
  'Approved',
  'Completed',
  'Cancelled',
]);

const PAYROLL_RUN_INCLUDE = {
  createdBy: { select: SAFE_USER_MINI },
  approvedBy: { select: SAFE_USER_MINI },
};

function formatPayrollRun(row, includeItems = false) {
  const formatted = {
    id: row.id,
    period: row.period,
    month: row.monthLabel,
    monthLabel: row.monthLabel,
    monthNumber: row.month,
    year: row.year,
    employees: row.employeeCount,
    employeeCount: row.employeeCount,
    workingDays: row.workingDays,
    grossTotal: Number(row.grossTotal || 0),
    deductionsTotal: Number(row.deductionsTotal || 0),
    netTotal: Number(row.netTotal || 0),
    paidCount: row.paidCount,
    pendingCount: row.pendingCount,
    failedCount: row.failedCount,
    status: row.status,
    notes: row.notes || '',
    createdById: row.createdById ?? null,
    createdByName: row.createdBy?.fullName || 'Admin',
    approvedById: row.approvedById ?? null,
    approvedByName: row.approvedBy?.fullName || '',
    processedAt: row.processedAt ? new Date(row.processedAt).toISOString() : null,
    approvedAt: row.approvedAt ? new Date(row.approvedAt).toISOString() : null,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    persistence: 'API / Database',
  };
  if (includeItems && Array.isArray(row.items)) {
    formatted.items = row.items.map((item) => ({
      id: item.id,
      userId: item.userId,
      employeeCode: item.employeeCode,
      employeeName: item.employeeName,
      department: item.department,
      designation: item.designation,
      baseSalary: Number(item.baseSalary || 0),
      payableDays: Number(item.payableDays || 0),
      proratedBasic: Number(item.proratedBasic || 0),
      allowances: Number(item.allowances || 0),
      grossSalary: Number(item.grossSalary || 0),
      pfDeduction: Number(item.pfDeduction || 0),
      profTax: Number(item.profTax || 0),
      deductions: Number(item.deductions || 0),
      netSalary: Number(item.netSalary || 0),
      status: item.status,
      paymentId: item.paymentId ?? null,
      note: item.note || '',
    }));
  }
  return formatted;
}

async function listAdminPayrollRuns() {
  const rows = await prisma.payrollRun.findMany({
    include: PAYROLL_RUN_INCLUDE,
    orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
  });
  return {
    runs: rows.map((r) => formatPayrollRun(r, false)),
    persistence: 'API / Database',
  };
}

async function getAdminPayrollRunById(id) {
  const numericId = parsePositiveId(id, 'payroll run ID');
  const row = await prisma.payrollRun.findUnique({
    where: { id: numericId },
    include: {
      ...PAYROLL_RUN_INCLUDE,
      items: { orderBy: { employeeCode: 'asc' } },
    },
  });
  if (!row) throw createHttpError(404, 'Payroll run not found.');
  return { run: formatPayrollRun(row, true) };
}

async function createAdminPayrollRun(payload = {}, actorUserId) {
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const month = Number(payload.month);
  const year = Number(payload.year);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw createHttpError(400, 'Payroll month must be an integer between 1 and 12.');
  }
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    throw createHttpError(400, 'Payroll year must be an integer between 2020 and 2100.');
  }

  const period = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;
  const notes = typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 500) : null;

  const existing = await prisma.payrollRun.findUnique({ where: { period } });
  if (existing) {
    throw createHttpError(409, `A payroll run for ${monthLabel} (${period}) already exists.`);
  }

  const settings = await prisma.systemSetting.findUnique({ where: { key: 'default' } });
  const workingDays = Number(settings?.workingDaysPerMonth || ENV.WORKING_DAYS_PER_MONTH || 26);

  const [users, salaryPayments] = await Promise.all([
    prisma.user.findMany({
      where: { employmentStatus: { not: 'exited' } },
      select: {
        id: true,
        fullName: true,
        department: true,
        jobTitle: true,
        monthlySalary: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
      },
      orderBy: { id: 'asc' },
    }),
    prisma.payment.findMany({
      where: { type: 'Salary' },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const paymentByUser = new Map();
  salaryPayments.forEach((p) => {
    if (!paymentByUser.has(p.userId)) paymentByUser.set(p.userId, p);
  });

  const itemData = users.map((u) => {
    const payableDays = calculatePayableDays(u);
    const proratedBasic = calculateGrossSalary(u.monthlySalary, u);
    const allowances = Math.round(proratedBasic * 0.2 * 100) / 100;
    const grossSalary = Math.round((proratedBasic + allowances) * 100) / 100;
    const pfDeduction = Math.round(proratedBasic * 0.12 * 100) / 100;
    const profTax = proratedBasic > 0 ? 200 : 0;
    const deductions = Math.round((pfDeduction + profTax) * 100) / 100;
    const netSalary = Math.max(0, Math.round((grossSalary - deductions) * 100) / 100);
    const matchedPayment = paymentByUser.get(u.id);
    return {
      userId: u.id,
      employeeCode: `ZYR-${String(u.id).padStart(3, '0')}`,
      employeeName: u.fullName,
      department: u.department || 'Unassigned',
      designation: u.jobTitle || '—',
      baseSalary: Number(u.monthlySalary || 0),
      payableDays,
      proratedBasic,
      allowances,
      grossSalary,
      pfDeduction,
      profTax,
      deductions,
      netSalary,
      status: matchedPayment?.status || 'Pending',
      paymentId: matchedPayment?.id ?? null,
    };
  });

  const grossTotal = Math.round(itemData.reduce((a, r) => a + r.grossSalary, 0) * 100) / 100;
  const deductionsTotal = Math.round(itemData.reduce((a, r) => a + r.deductions, 0) * 100) / 100;
  const netTotal = Math.round(itemData.reduce((a, r) => a + r.netSalary, 0) * 100) / 100;
  const paidCount = itemData.filter((r) => r.status === 'Paid').length;
  const pendingCount = itemData.filter((r) => r.status === 'Pending').length;
  const failedCount = itemData.filter((r) => r.status === 'Failed').length;

  const created = await prisma.$transaction(async (tx) => {
    const run = await tx.payrollRun.create({
      data: {
        period,
        monthLabel,
        month,
        year,
        employeeCount: itemData.length,
        workingDays,
        grossTotal,
        deductionsTotal,
        netTotal,
        paidCount,
        pendingCount,
        failedCount,
        status: 'Draft',
        notes,
        createdById: Number(actorUserId),
        items: { create: itemData },
      },
      include: {
        ...PAYROLL_RUN_INCLUDE,
        items: { orderBy: { employeeCode: 'asc' } },
      },
    });
    return run;
  });

  return { run: formatPayrollRun(created, true) };
}

async function updateAdminPayrollRunStatus(id, nextStatus, actorUserId) {
  const numericId = parsePositiveId(id, 'payroll run ID');
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  if (!VALID_PAYROLL_RUN_STATUSES.has(nextStatus)) {
    throw createHttpError(400, 'Invalid payroll run status.');
  }

  const existing = await prisma.payrollRun.findUnique({
    where: { id: numericId },
    include: PAYROLL_RUN_INCLUDE,
  });
  if (!existing) throw createHttpError(404, 'Payroll run not found.');

  const allowedTransitions = {
    Draft: ['Processing', 'Cancelled'],
    Processing: ['Approved', 'Cancelled'],
    Approved: ['Completed'],
    Completed: [],
    Cancelled: [],
  };
  if (
    existing.status !== nextStatus &&
    !(allowedTransitions[existing.status] || []).includes(nextStatus)
  ) {
    throw createHttpError(
      409,
      `Cannot transition payroll run from "${existing.status}" to "${nextStatus}".`
    );
  }

  const data = { status: nextStatus };
  if (nextStatus === 'Processing' && !existing.processedAt) {
    data.processedAt = new Date();
  }
  if (nextStatus === 'Approved') {
    data.approvedById = Number(actorUserId);
    data.approvedAt = new Date();
  }

  const updated = await prisma.payrollRun.update({
    where: { id: numericId },
    data,
    include: PAYROLL_RUN_INCLUDE,
  });

  return {
    before: formatPayrollRun(existing, false),
    run: formatPayrollRun(updated, false),
  };
}

// ============================================================================
// 4. Failed Payments Tracking, Retry History & Resolution
// ============================================================================

function formatPaymentDetail(p) {
  return {
    id: p.id,
    userId: p.userId,
    name: p.user?.fullName || 'Unknown',
    type: p.type,
    amount: Number(p.amount || 0),
    due: p.dueDate,
    status: p.status,
    paidAt: p.paidAt ? new Date(p.paidAt).toISOString().slice(0, 10) : '',
    failureReason: p.failureReason || '',
    retryCount: Number(p.retryCount || 0),
    lastRetryAt: p.lastRetryAt ? new Date(p.lastRetryAt).toISOString() : null,
    retryHistory: Array.isArray(p.retryHistory) ? p.retryHistory : [],
    resolvedAt: p.resolvedAt ? new Date(p.resolvedAt).toISOString() : null,
    resolvedById: p.resolvedById ?? null,
    resolvedByName: p.resolvedBy?.fullName || '',
    resolutionNote: p.resolutionNote || '',
  };
}

async function listFailedPayments(query = {}) {
  const { search = '', includeResolved = 'false' } = query;
  const where =
    includeResolved === 'true'
      ? { OR: [{ status: 'Failed' }, { retryCount: { gt: 0 } }, { resolvedAt: { not: null } }] }
      : { status: 'Failed' };

  const rows = await prisma.payment.findMany({
    where,
    include: {
      user: { select: { fullName: true } },
      resolvedBy: { select: SAFE_USER_MINI },
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  });

  let payments = rows.map(formatPaymentDetail);
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    payments = payments.filter((p) =>
      `${p.name} ${p.type} ${p.failureReason} ${p.resolutionNote} ${p.status}`
        .toLowerCase()
        .includes(q)
    );
  }
  return { payments, persistence: 'API / Database' };
}

async function retryAdminPayment(paymentId, note, actorUserId) {
  const numericId = parsePositiveId(paymentId, 'payment ID');
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const existing = await prisma.payment.findUnique({
    where: { id: numericId },
    include: { user: { select: { fullName: true } }, resolvedBy: { select: SAFE_USER_MINI } },
  });
  if (!existing) throw createHttpError(404, 'Payment record not found.');
  if (existing.status !== 'Failed') {
    throw createHttpError(409, 'Only Failed payments can be queued for retry.');
  }

  const nowIso = new Date().toISOString();
  const prevHistory = Array.isArray(existing.retryHistory) ? existing.retryHistory : [];
  const nextRetryCount = Number(existing.retryCount || 0) + 1;
  const entry = {
    attempt: nextRetryCount,
    retriedAt: nowIso,
    retriedById: Number(actorUserId),
    previousReason: existing.failureReason || '',
    note: String(note || '').trim().slice(0, 300),
  };

  const updated = await prisma.payment.update({
    where: { id: numericId },
    data: {
      status: 'Pending',
      retryCount: nextRetryCount,
      lastRetryAt: new Date(nowIso),
      retryHistory: [...prevHistory, entry],
    },
    include: { user: { select: { fullName: true } }, resolvedBy: { select: SAFE_USER_MINI } },
  });

  return {
    before: formatPaymentDetail(existing),
    payment: formatPaymentDetail(updated),
  };
}

async function resolveAdminPayment(paymentId, resolutionNote, actorUserId) {
  const numericId = parsePositiveId(paymentId, 'payment ID');
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  const existing = await prisma.payment.findUnique({
    where: { id: numericId },
    include: { user: { select: { fullName: true } }, resolvedBy: { select: SAFE_USER_MINI } },
  });
  if (!existing) throw createHttpError(404, 'Payment record not found.');
  if (existing.status !== 'Failed' && existing.status !== 'Pending') {
    throw createHttpError(409, 'Payment is already Paid.');
  }

  const now = new Date();
  const updated = await prisma.payment.update({
    where: { id: numericId },
    data: {
      status: 'Paid',
      paidAt: now,
      resolvedAt: now,
      resolvedById: Number(actorUserId),
      resolutionNote: String(resolutionNote || 'Resolved manually by Admin').trim().slice(0, 500),
    },
    include: { user: { select: { fullName: true } }, resolvedBy: { select: SAFE_USER_MINI } },
  });

  return {
    before: formatPaymentDetail(existing),
    payment: formatPaymentDetail(updated),
  };
}

// ============================================================================
// 5. Persistent Project Documents (Local Private Storage Adapter)
// ============================================================================

const PROJECT_DOC_INCLUDE = {
  uploadedBy: { select: SAFE_USER_MINI },
  milestone: { select: { id: true, title: true } },
};

function formatProjectDocument(row) {
  const sizeBytes = Number(row.sizeBytes || 0);
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

  return {
    id: row.id,
    projectId: row.projectId,
    milestoneId: row.milestoneId ?? null,
    milestoneTitle: row.milestone?.title || '',
    originalName: row.originalName,
    name: row.originalName,
    mimeType: row.mimeType,
    sizeBytes,
    sizeLabel,
    storageDriver: row.storageDriver || 'local',
    uploadedById: row.uploadedById ?? null,
    uploadedByName: row.uploadedBy?.fullName || 'Admin',
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    attachedAt: row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : '',
    persistence: 'API / Database',
  };
}

async function listProjectDocuments(projectId) {
  const numericProjectId = parsePositiveId(projectId, 'project ID');
  const project = await prisma.project.findUnique({
    where: { id: numericProjectId },
    select: { id: true, name: true },
  });
  if (!project) throw createHttpError(404, 'Project not found.');

  const docs = await prisma.projectDocument.findMany({
    where: { projectId: numericProjectId },
    include: PROJECT_DOC_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });

  return {
    documents: docs.map(formatProjectDocument),
    storageNotice:
      'Metadata is persisted in PostgreSQL; binary files use local private server disk storage (configure S3/R2 object storage for multi-instance production hosting).',
  };
}

async function uploadProjectDocument(projectId, file, milestoneIdRaw, actorUserId) {
  const numericProjectId = parsePositiveId(projectId, 'project ID');
  if (!actorUserId) throw createHttpError(401, 'Authentication required.');
  if (!file) throw createHttpError(400, 'Please attach a document file.');

  const project = await prisma.project.findUnique({
    where: { id: numericProjectId },
    select: { id: true, name: true },
  });
  if (!project) throw createHttpError(404, 'Project not found.');

  let milestoneId = null;
  if (milestoneIdRaw !== undefined && milestoneIdRaw !== null && milestoneIdRaw !== '') {
    milestoneId = parsePositiveId(milestoneIdRaw, 'milestone ID');
    const ms = await prisma.projectMilestone.findUnique({
      where: { id: milestoneId },
      select: { id: true, projectId: true },
    });
    if (!ms || ms.projectId !== numericProjectId) {
      throw createHttpError(400, 'Referenced milestone does not belong to this project.');
    }
  }

  const validated = validateUploadedDocument(file);
  const stored = saveDocumentBuffer(validated.ext, file.buffer);

  try {
    const created = await prisma.projectDocument.create({
      data: {
        projectId: numericProjectId,
        milestoneId,
        originalName: validated.originalName,
        storedName: stored.storedName,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        storagePath: stored.storagePath,
        storageDriver: stored.storageDriver,
        uploadedById: Number(actorUserId),
      },
      include: PROJECT_DOC_INCLUDE,
    });
    return {
      projectName: project.name,
      document: formatProjectDocument(created),
    };
  } catch (err) {
    // Roll back written disk file if DB insert fails
    deleteStoredDocument(stored.storedName);
    throw err;
  }
}

async function getProjectDocumentForDownload(documentId) {
  const numericId = parsePositiveId(documentId, 'document ID');
  const doc = await prisma.projectDocument.findUnique({
    where: { id: numericId },
    include: PROJECT_DOC_INCLUDE,
  });
  if (!doc) throw createHttpError(404, 'Document not found.');

  const fullPath = resolveSafeStoragePath(doc.storedName);
  if (!fs.existsSync(fullPath)) {
    throw createHttpError(404, 'Document file is missing from server storage.');
  }

  return {
    document: formatProjectDocument(doc),
    fullPath,
    mimeType: doc.mimeType || 'application/octet-stream',
    originalName: doc.originalName,
  };
}

async function deleteProjectDocument(documentId) {
  const numericId = parsePositiveId(documentId, 'document ID');
  const doc = await prisma.projectDocument.findUnique({
    where: { id: numericId },
    include: {
      ...PROJECT_DOC_INCLUDE,
      project: { select: { name: true } },
    },
  });
  if (!doc) throw createHttpError(404, 'Document not found.');

  await prisma.projectDocument.delete({ where: { id: numericId } });
  deleteStoredDocument(doc.storedName);

  return {
    deleted: true,
    id: numericId,
    projectName: doc.project?.name || `Project #${doc.projectId}`,
    before: formatProjectDocument(doc),
  };
}

module.exports = {
  DEFAULT_SYSTEM_SETTINGS,
  getAdminSystemSettings,
  updateAdminSystemSettings,
  resetAdminSystemSettings,
  VALID_EXPENSE_CATEGORIES,
  listAdminExpenses,
  getAdminExpenseById,
  createAdminExpense,
  updateAdminExpense,
  transitionExpenseStatus,
  listAdminPayrollRuns,
  getAdminPayrollRunById,
  createAdminPayrollRun,
  updateAdminPayrollRunStatus,
  listFailedPayments,
  retryAdminPayment,
  resolveAdminPayment,
  listProjectDocuments,
  uploadProjectDocument,
  getProjectDocumentForDownload,
  deleteProjectDocument,
};
