import { BRAND } from '../config/brand';
import { ENV } from '../config/env';

export const INITIAL_PROJECTS = [
  {
    id: 1,
    n: 'Sample Project A',
    t: [1, 3],
    doc: 'Service agreement',
    m: [
      { id: 1, title: '30% advance', amount: 150000, status: 'Paid' },
      { id: 2, title: '40% after demo', amount: 200000, status: 'Invoiced' },
      { id: 3, title: '30% on delivery', amount: 150000, status: 'Not due' },
    ],
  },
  {
    id: 2,
    n: 'Sample Project B',
    t: [5],
    doc: 'Terms of service',
    m: [
      { id: 4, title: 'Setup fee', amount: 60000, status: 'Overdue' },
      { id: 5, title: 'Final delivery', amount: 140000, status: 'Not due' },
    ],
  },
];

export const MILESTONE_LABELS = {
  'Not due': 'Not yet due',
  Invoiced: 'Bill sent, waiting',
  Paid: 'Money received',
  Overdue: 'Payment late',
};

export const MILESTONE_STATUS_ALIASES = {
  NotDue: 'Not due',
};

export const INITIAL_TEAM_ACTIVITY = [
  { initials: 'AK', title: 'Arun completed a task', detail: 'Updated HRMS profile page · 10 min ago' },
  { initials: 'SR', title: 'Sara checked in', detail: 'Today · 9:12 AM' },
  { initials: 'VK', title: 'Vikram requested leave', detail: 'Today · 8:45 AM' },
];

export const INITIAL_VIEW_LOGS = [];

/* Phase 1 — Executive Dashboard illustrative demo trends (all values in INR / % ) */
export const INITIAL_FINANCE_MONTHLY_TREND = [
  { label: 'Jul', billed: 120000, collected: 110000 },
  { label: 'Aug', billed: 145000, collected: 132000 },
  { label: 'Sep', billed: 180000, collected: 150000 },
  { label: 'Oct', billed: 165000, collected: 160000 },
  { label: 'Nov', billed: 210000, collected: 175000 },
  { label: 'Dec', billed: 260000, collected: 150000 },
];

export const INITIAL_ATTENDANCE_MONTHLY_TREND = [
  { label: 'Jul', rate: 89 },
  { label: 'Aug', rate: 91 },
  { label: 'Sep', rate: 87 },
  { label: 'Oct', rate: 93 },
  { label: 'Nov', rate: 90 },
  { label: 'Dec', rate: 92 },
];

export const ANNOUNCEMENT_CATEGORIES = ['Policy', 'Event', 'Payroll', 'General', 'Urgent'];
export const ANNOUNCEMENT_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];
export const ANNOUNCEMENT_STATUS_OPTIONS = ['Draft', 'Published', 'Archived'];
export const ANNOUNCEMENT_AUDIENCE_OPTIONS = [
  'All',
  'HR',
  'Employees',
  'Engineering',
  'Human Resources',
  'Sales',
  'Finance',
  'Management',
];

export const ANNOUNCEMENT_CATEGORY_TONES = {
  Policy: 'blue',
  Event: 'green',
  Payroll: 'orange',
  General: 'blue',
  Urgent: 'red',
};

export const INITIAL_ANNOUNCEMENTS = [
  {
    id: 1,
    title: 'December Payroll Cut-off',
    category: 'Payroll',
    audience: 'All',
    priority: 'High',
    status: 'Published',
    pinned: true,
    publishDate: '2026-12-26',
    expiryDate: '2026-12-31',
    detail: 'Ensure all attendance logs and reimbursement requests are finalized before EOD.',
    author: 'Priya M',
    updatedAt: '2026-12-26',
  },
  {
    id: 2,
    title: 'New Year Office Holiday Schedule',
    category: 'Event',
    audience: 'All',
    priority: 'Normal',
    status: 'Published',
    pinned: true,
    publishDate: '2026-12-27',
    expiryDate: '2027-01-02',
    detail: 'Organization remains closed on Jan 01, 2027. Regular check-ins resume Jan 02.',
    author: 'Priya M',
    updatedAt: '2026-12-27',
  },
  {
    id: 3,
    title: 'Q1 Performance Review Cycle',
    category: 'Policy',
    audience: 'Employees',
    priority: 'Normal',
    status: 'Published',
    pinned: false,
    publishDate: '2026-12-29',
    expiryDate: '2027-01-31',
    detail: 'Department heads to submit goal alignment sheets for engineering and sales teams.',
    author: 'Priya M',
    updatedAt: '2026-12-29',
  },
  {
    id: 4,
    title: 'Annual Security Awareness Refresh',
    category: 'Urgent',
    audience: 'Engineering',
    priority: 'Urgent',
    status: 'Draft',
    pinned: false,
    publishDate: '2027-01-05',
    expiryDate: '2027-01-20',
    detail: 'All engineering staff must complete password hygiene and access control verification.',
    author: 'Priya M',
    updatedAt: '2026-12-30',
  },
];

/* Kept derived from INITIAL_ANNOUNCEMENTS for backward compatibility */
export const INITIAL_ANNOUNCEMENTS_PREVIEW = INITIAL_ANNOUNCEMENTS.filter(
  (a) => a.status === 'Published'
).map((a) => ({
  id: a.id,
  title: a.title,
  category: a.category,
  tone: ANNOUNCEMENT_CATEGORY_TONES[a.category] || 'blue',
  date: a.publishDate,
  detail: a.detail,
  pinned: a.pinned,
}));

/* Phase 2 — Employee Management constants & supplemental profile metadata
 * Keyed by existing hr.seed.js employee names to avoid duplicating employee records.
 */
export const EMPLOYEE_STATUS_OPTIONS = ['Active', 'On Leave', 'Inactive'];
export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Intern'];
export const WORK_LOCATIONS = ['Office', 'Hybrid', 'Remote'];
export const GENDER_OPTIONS = ['Prefer not to say', 'Female', 'Male', 'Non-binary'];
export const ADMIN_DEPARTMENTS_FALLBACK = [
  'Engineering',
  'Human Resources',
  'Sales',
  'Finance',
  'Management',
  'Operations',
  'Marketing',
  'Other',
];

export const ADMIN_EMPLOYEE_META = {
  'Teenu S': {
    id: 1,
    employeeCode: 'ZYR-001',
    email: `teenu@${BRAND.DEMO_DOMAIN}`,
    phone: '+91 98400 10001',
    role: 'user',
    joiningDate: '2026-06-01',
    monthlySalary: 30000,
    employmentType: 'Full-time',
    workLocation: 'Office',
    managerName: 'Priya M',
    dateOfBirth: '2000-04-12',
    gender: 'Female',
    address: '14 Anna Nagar West, Chennai, TN',
    emergencyContact: 'Suresh K · +91 98400 20001',
    avatarUrl: '',
  },
  'Arun K': {
    id: 2,
    employeeCode: 'ZYR-002',
    email: `arun@${BRAND.DEMO_DOMAIN}`,
    phone: '+91 98400 10002',
    role: 'user',
    joiningDate: '2026-08-10',
    monthlySalary: 35000,
    employmentType: 'Full-time',
    workLocation: 'Hybrid',
    managerName: 'Priya M',
    dateOfBirth: '1997-09-23',
    gender: 'Male',
    address: '28 Velachery Main Rd, Chennai, TN',
    emergencyContact: 'Karthik R · +91 98400 20002',
    avatarUrl: '',
  },
  'Sara R': {
    id: 3,
    employeeCode: 'ZYR-003',
    email: `hr@${BRAND.DEMO_DOMAIN}`,
    phone: '+91 98400 10003',
    role: 'hr',
    joiningDate: '2026-02-15',
    monthlySalary: 32000,
    employmentType: 'Full-time',
    workLocation: 'Office',
    managerName: 'Priya M',
    dateOfBirth: '1995-11-08',
    gender: 'Female',
    address: '9 Adyar 2nd Avenue, Chennai, TN',
    emergencyContact: 'Meena R · +91 98400 20003',
    avatarUrl: '',
  },
  'Vikram K': {
    id: 4,
    employeeCode: 'ZYR-004',
    email: `vikram@${BRAND.DEMO_DOMAIN}`,
    phone: '+91 98400 10004',
    role: 'user',
    joiningDate: '2026-05-15',
    monthlySalary: 32000,
    employmentType: 'Full-time',
    workLocation: 'Hybrid',
    managerName: 'Priya M',
    dateOfBirth: '1996-02-19',
    gender: 'Male',
    address: '42 T Nagar North, Chennai, TN',
    emergencyContact: 'Deepa K · +91 98400 20004',
    avatarUrl: '',
  },
  'Priya M': {
    id: 5,
    employeeCode: 'ZYR-005',
    email: `admin@${BRAND.DEMO_DOMAIN}`,
    phone: '+91 98400 10005',
    role: 'admin',
    joiningDate: '2025-01-10',
    monthlySalary: 65000,
    employmentType: 'Full-time',
    workLocation: 'Office',
    managerName: 'Board of Directors',
    dateOfBirth: '1989-07-04',
    gender: 'Female',
    address: '5 Boat Club Rd, RA Puram, Chennai, TN',
    emergencyContact: 'Rohan M · +91 98400 20005',
    avatarUrl: '',
  },
};

export function normalizeEmployeeStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'on leave' || s === 'on_leave' || s === 'leave') return 'On Leave';
  if (s === 'inactive' || s === 'exited' || s === 'disabled') return 'Inactive';
  return 'Active';
}

export function formatEmployeeCode(num) {
  return `ZYR-${String(num).padStart(3, '0')}`;
}

export function buildAdminEmployees(workspaceEmployees = [], workspaceStaff = []) {
  const staffByName = new Map(workspaceStaff.map((st) => [st.n, st]));

  return workspaceEmployees.map((emp, idx) => {
    const meta = ADMIN_EMPLOYEE_META[emp.name] || {};
    const staffRec = staffByName.get(emp.name);
    const id = meta.id || staffRec?.id || idx + 1;
    const isEmailLike = String(emp.name || '').includes('@');

    return {
      id,
      employeeCode: meta.employeeCode || formatEmployeeCode(id),
      fullName: emp.name || 'Unnamed Employee',
      email:
        meta.email ||
        (isEmailLike
          ? String(emp.name).toLowerCase()
          : `${String(emp.name || `user${id}`).toLowerCase().replace(/[^a-z0-9]+/g, '.')}@${BRAND.DEMO_DOMAIN}`),
      phone: meta.phone || '',
      department: emp.department || 'Not provided',
      designation: emp.jobTitle || 'Not provided',
      role: meta.role || 'user',
      joiningDate: meta.joiningDate || staffRec?.j || '',
      leavingDate: staffRec?.x || '',
      monthlySalary: meta.monthlySalary ?? staffRec?.s ?? 0,
      status: normalizeEmployeeStatus(emp.status),
      employmentType: meta.employmentType || 'Full-time',
      workLocation: meta.workLocation || 'Office',
      managerName: meta.managerName || '',
      dateOfBirth: meta.dateOfBirth || '',
      gender: meta.gender || 'Prefer not to say',
      address: meta.address || '',
      emergencyContact: meta.emergencyContact || '',
      avatarUrl: meta.avatarUrl || '',
    };
  });
}

/* Phase 3 — Attendance Monitoring constants & supplemental daily metadata
 * Derived alongside existing hr.seed.js / adminEmployees so no employee list is duplicated.
 * Monthly fallback counts for staff missing from INITIAL_STAFF mirror server/src/seed/seedData.js.
 */
export const ATTENDANCE_STATUS_OPTIONS = ['Present', 'Late', 'On Leave', 'Half Day', 'Absent'];

export const ATTENDANCE_MONTH_OPTIONS = [
  { key: '2026-10', label: 'October 2026', year: 2026, monthIndex: 9 },
  { key: '2026-11', label: 'November 2026', year: 2026, monthIndex: 10 },
  { key: '2026-12', label: 'December 2026', year: 2026, monthIndex: 11 },
  { key: '2027-01', label: 'January 2027', year: 2027, monthIndex: 0 },
];

/* Deterministic per-month deltas for Demo mode so switching months updates KPIs,
 * department rates, table counts, and CSV exports. December 2026 is exact baseline (0).
 */
export const ATTENDANCE_MONTH_OFFSETS = {
  '2026-10': { pDelta: 1, lDelta: 0, halfDelta: 0 },
  '2026-11': { pDelta: -1, lDelta: 1, halfDelta: 1 },
  '2026-12': { pDelta: 0, lDelta: 0, halfDelta: 0 },
  '2027-01': { pDelta: -2, lDelta: 0, halfDelta: 0 },
};

export const ADMIN_ATTENDANCE_META = {
  'Teenu S': { checkIn: '09:14 AM', checkOut: '—', todayStatus: 'Present', isLate: false },
  'Arun K': { checkIn: '09:48 AM', checkOut: '—', todayStatus: 'Late', isLate: true },
  'Sara R': { checkIn: '09:12 AM', checkOut: '—', todayStatus: 'Present', isLate: false },
  'Vikram K': {
    checkIn: '—',
    checkOut: '—',
    todayStatus: 'On Leave',
    isLate: false,
    p: 20,
    l: 2,
    h: 1,
    half: 0,
  },
  'Priya M': {
    checkIn: '08:58 AM',
    checkOut: '—',
    todayStatus: 'Present',
    isLate: false,
    p: 24,
    l: 1,
    h: 1,
    half: 0,
  },
};

export function buildAdminAttendanceRecords(
  adminEmployees = [],
  workspaceStaff = [],
  workingDays = 26,
  monthKey = '2026-12'
) {
  const staffByName = new Map(workspaceStaff.map((s) => [s.n, s]));
  const offset = ATTENDANCE_MONTH_OFFSETS[monthKey] || { pDelta: 0, lDelta: 0, halfDelta: 0 };

  return adminEmployees.map((emp) => {
    const staffRec = staffByName.get(emp.fullName);
    const meta = ADMIN_ATTENDANCE_META[emp.fullName] || {};

    const baseP = staffRec?.p ?? meta.p ?? 0;
    const baseL = staffRec?.l ?? meta.l ?? 0;
    const baseH = staffRec?.h ?? meta.h ?? 0;
    const baseHalf = staffRec?.half ?? meta.half ?? 0;
    const hasActivity = baseP + baseL + baseH + baseHalf > 0;

    const p = hasActivity ? Math.max(0, Math.min(workingDays - baseH, baseP + offset.pDelta)) : 0;
    const l = hasActivity ? Math.max(0, baseL + offset.lDelta) : 0;
    const h = baseH;
    const half = hasActivity ? Math.max(0, baseHalf + offset.halfDelta) : 0;
    const payableDays = Math.min(workingDays, p + l + h + half * 0.5);
    const rate = workingDays ? Math.min(100, Math.round((payableDays / workingDays) * 100)) : 0;

    let todayStatus = meta.todayStatus || (emp.status === 'On Leave' ? 'On Leave' : emp.status === 'Inactive' ? 'Absent' : 'Present');
    if (emp.status === 'On Leave') todayStatus = 'On Leave';
    if (emp.status === 'Inactive') todayStatus = 'Absent';

    return {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      n: emp.fullName,
      email: emp.email,
      avatarUrl: emp.avatarUrl || '',
      department: emp.department || 'Unassigned',
      designation: emp.designation || '—',
      employmentStatus: emp.status,
      j: emp.joiningDate || staffRec?.j || '',
      checkIn: todayStatus === 'On Leave' || todayStatus === 'Absent' ? '—' : meta.checkIn || '09:15 AM',
      checkOut: todayStatus === 'On Leave' || todayStatus === 'Absent' ? '—' : meta.checkOut || '—',
      isLate: todayStatus === 'Late' || Boolean(meta.isLate && todayStatus === 'Present'),
      todayStatus,
      p,
      l,
      h,
      half,
      payableDays,
      rate,
    };
  });
}

/* Phase 3 — Module 2: Leave Monitoring constants & supplemental metadata
 * Enriches existing WorkspaceContext/hr.seed.js leave records without duplicating lists.
 */
export const LEAVE_STATUS_OPTIONS = ['Pending', 'Approved', 'Rejected'];
export const LEAVE_TYPE_OPTIONS = ['Personal', 'Medical', 'Casual', 'Annual', 'Emergency'];

export const DEFAULT_ANNUAL_LEAVE_QUOTA = {
  Casual: 8,
  Medical: 6,
  Annual: 12,
  total: 26,
};

export const ADMIN_LEAVE_META = {
  1: {
    leaveType: 'Personal',
    days: 2,
    appliedAt: '2026-12-28',
    reviewedBy: '',
    reviewedAt: '',
    remark: '',
  },
  2: {
    leaveType: 'Medical',
    days: 1,
    appliedAt: '2026-12-29',
    reviewedBy: '',
    reviewedAt: '',
    remark: '',
  },
};

/* Baseline previously approved leave days per employee (matches hr.seed.js / seedData.js paidLeaves) */
export const ADMIN_LEAVE_BALANCES_BASELINE = {
  'Teenu S': 2,
  'Arun K': 0,
  'Sara R': 0,
  'Vikram K': 2,
  'Priya M': 1,
};

function estimateLeaveDays(datesText = '') {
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

function matchEmployeeByLeaveName(leaveName, adminEmployees = []) {
  const clean = String(leaveName || '').trim().toLowerCase();
  if (!clean) return null;

  const exact = adminEmployees.find((e) => e.fullName.toLowerCase() === clean);
  if (exact) return exact;

  // Handle "Vikram Kumar" <-> "Vikram K" safely
  const firstWord = clean.split(/\s+/)[0];
  return (
    adminEmployees.find((e) => {
      const empParts = e.fullName.toLowerCase().split(/\s+/);
      return empParts[0] === firstWord;
    }) || null
  );
}

export function buildAdminLeaves(workspaceLeaves = [], adminEmployees = [], reviewMetaMap = {}) {
  return workspaceLeaves.map((leave) => {
    const emp = matchEmployeeByLeaveName(leave.name, adminEmployees);
    const seedMeta = ADMIN_LEAVE_META[leave.id] || {};
    const runtimeMeta = reviewMetaMap[leave.id] || {};

    return {
      id: leave.id,
      employeeId: emp?.id || null,
      employeeCode: emp?.employeeCode || '—',
      name: leave.name,
      employeeName: emp?.fullName || leave.name,
      avatarUrl: emp?.avatarUrl || '',
      department: emp?.department || 'Unassigned',
      designation: emp?.designation || '—',
      dates: leave.dates || '—',
      reason: leave.reason || '—',
      leaveType: runtimeMeta.leaveType || seedMeta.leaveType || 'Personal',
      days: runtimeMeta.days ?? seedMeta.days ?? estimateLeaveDays(leave.dates),
      appliedAt: seedMeta.appliedAt || '2026-12-30',
      status: leave.status || 'Pending',
      reviewedBy: runtimeMeta.reviewedBy || seedMeta.reviewedBy || '',
      reviewedAt: runtimeMeta.reviewedAt || seedMeta.reviewedAt || '',
      remark: runtimeMeta.remark || seedMeta.remark || '',
    };
  });
}

export function buildAdminLeaveBalances(adminEmployees = [], enrichedLeaves = []) {
  const quota = DEFAULT_ANNUAL_LEAVE_QUOTA.total;

  return adminEmployees.map((emp) => {
    const empLeaves = enrichedLeaves.filter(
      (l) =>
        (l.employeeId && l.employeeId === emp.id) ||
        l.employeeName.toLowerCase() === emp.fullName.toLowerCase()
    );
    const baselineUsed = ADMIN_LEAVE_BALANCES_BASELINE[emp.fullName] ?? 0;
    const newlyApprovedDays = empLeaves
      .filter((l) => l.status === 'Approved')
      .reduce((acc, l) => acc + (Number(l.days) || 0), 0);
    const pendingDays = empLeaves
      .filter((l) => l.status === 'Pending')
      .reduce((acc, l) => acc + (Number(l.days) || 0), 0);

    const used = baselineUsed + newlyApprovedDays;
    const remaining = Math.max(0, quota - used);
    const utilizationPct = quota ? Math.min(100, Math.round((used / quota) * 100)) : 0;

    return {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      avatarUrl: emp.avatarUrl || '',
      department: emp.department || 'Unassigned',
      designation: emp.designation || '—',
      quota,
      baselineUsed,
      approvedDays: newlyApprovedDays,
      used,
      pendingDays,
      remaining,
      utilizationPct,
      totalRequests: empLeaves.length,
    };
  });
}

/* Phase 3 — Module 3: Payroll & Finance constants & zero-duplication builders
 * Reuses existing adminEmployees, attendanceRecords, projects, and payments.
 */
export const PAYROLL_STATUS_OPTIONS = ['Paid', 'Pending', 'Failed'];

export const INITIAL_PAYROLL_HISTORY = [
  {
    id: '2026-09',
    month: 'September 2026',
    employees: 4,
    grossTotal: 148200,
    deductionsTotal: 16400,
    netTotal: 131800,
    paidCount: 4,
    pendingCount: 0,
    failedCount: 0,
    status: 'Paid',
  },
  {
    id: '2026-10',
    month: 'October 2026',
    employees: 4,
    grossTotal: 151500,
    deductionsTotal: 16800,
    netTotal: 134700,
    paidCount: 4,
    pendingCount: 0,
    failedCount: 0,
    status: 'Paid',
  },
  {
    id: '2026-11',
    month: 'November 2026',
    employees: 5,
    grossTotal: 186400,
    deductionsTotal: 20200,
    netTotal: 166200,
    paidCount: 5,
    pendingCount: 0,
    failedCount: 0,
    status: 'Paid',
  },
];

/* Illustrative non-payroll operating expenses (no Expense table in schema.prisma yet) */
export const INITIAL_COMPANY_EXPENSES = [
  {
    id: 'exp-1',
    title: 'Cloud Infrastructure & Hosting',
    category: 'Infrastructure',
    vendor: 'Cloud Host Provider',
    amount: 18500,
    date: '2026-12-10',
    status: 'Paid',
  },
  {
    id: 'exp-2',
    title: 'Office Workspace Rent',
    category: 'Operations',
    vendor: 'Metro Workspace LLP',
    amount: 45000,
    date: '2026-12-05',
    status: 'Paid',
  },
  {
    id: 'exp-3',
    title: 'Productivity & SaaS Licenses',
    category: 'Software',
    vendor: 'Workspace Tools Inc',
    amount: 9200,
    date: '2026-12-28',
    status: 'Pending',
  },
  {
    id: 'exp-4',
    title: 'Client Travel & Onboarding',
    category: 'Travel',
    vendor: 'Corporate Travel Desk',
    amount: 12400,
    date: '2026-12-22',
    status: 'Paid',
  },
];

export function calculateSalaryComponents(monthlySalary = 0, payableDays = 0, workingDays = 26) {
  const safeSalary = Math.max(0, Number(monthlySalary) || 0);
  const safeDays = Math.max(0, Number(payableDays) || 0);
  const safeWorking = Math.max(1, Number(workingDays) || 26);

  const proratedBasic = Math.round((safeSalary / safeWorking) * safeDays * 100) / 100;
  // Illustrative allowance structure (20% HRA/Conveyance) & statutory deductions (12% PF + ₹200 PT)
  const allowances = Math.round(proratedBasic * 0.2 * 100) / 100;
  const grossSalary = Math.round((proratedBasic + allowances) * 100) / 100;
  const pfDeduction = Math.round(proratedBasic * 0.12 * 100) / 100;
  const profTax = proratedBasic > 0 ? 200 : 0;
  const deductions = Math.round((pfDeduction + profTax) * 100) / 100;
  const netSalary = Math.max(0, Math.round((grossSalary - deductions) * 100) / 100);

  return {
    baseSalary: safeSalary,
    proratedBasic,
    allowances,
    grossSalary,
    pfDeduction,
    profTax,
    deductions,
    netSalary,
  };
}

export function buildAdminPayrollRows(
  adminEmployees = [],
  attendanceRecords = [],
  workspacePayments = [],
  workingDays = 26,
  statusOverrides = {}
) {
  const attById = new Map(attendanceRecords.map((r) => [r.id, r]));
  const salaryPaymentByName = new Map();
  workspacePayments
    .filter((p) => p.type === 'Salary')
    .forEach((p) => salaryPaymentByName.set(String(p.name || '').toLowerCase(), p));

  return adminEmployees.map((emp) => {
    const att = attById.get(emp.id);
    const payableDays = att ? att.payableDays : workingDays;
    const comp = calculateSalaryComponents(emp.monthlySalary, payableDays, workingDays);
    const paymentMatch = salaryPaymentByName.get(emp.fullName.toLowerCase());
    const override = statusOverrides[emp.id];

    const status = override?.status || paymentMatch?.status || 'Pending';
    const note = override?.note || '';
    const updatedAt = override?.updatedAt || '';

    return {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      avatarUrl: emp.avatarUrl || '',
      department: emp.department || 'Unassigned',
      designation: emp.designation || '—',
      employmentStatus: emp.status,
      workingDays,
      payableDays,
      ...comp,
      status,
      note,
      updatedAt,
      paymentId: paymentMatch?.id || null,
    };
  });
}

/* Phase 4.4 — System Settings defaults (reuses BRAND, ENV, DEFAULT_ANNUAL_LEAVE_QUOTA) */
export const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
];

export const INDUSTRY_OPTIONS = [
  'Information Technology',
  'Financial Services',
  'Healthcare',
  'Manufacturing',
  'Retail & E-Commerce',
  'Education',
  'Consulting',
  'Other',
];

export const TEAM_SIZE_OPTIONS = ['1–20', '21–50', '51–200', '201–500', '500+'];
export const WEEKDAY_OPTIONS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const SESSION_TIMEOUT_OPTIONS = [15, 30, 60, 120, 240];

export const INITIAL_SYSTEM_SETTINGS = {
  // Organisation Profile
  organizationName: BRAND.NAME,
  industry: 'Information Technology',
  teamSize: '1–20',
  supportEmail: `support@${BRAND.DEMO_DOMAIN}`,
  address: 'Chennai, Tamil Nadu, India',
  timezone: 'Asia/Kolkata',
  currency: 'INR',

  // Work & Attendance Rules
  workingDaysPerMonth: ENV.WORKING_DAYS_PER_MONTH,
  workingHoursPerDay: 8,
  shiftStart: '09:00',
  shiftEnd: '18:00',
  lateGraceMinutes: 15,
  weeklyOffDays: ['Sun'],

  // Leave Policy Defaults (sourced from DEFAULT_ANNUAL_LEAVE_QUOTA)
  casualLeaveQuota: DEFAULT_ANNUAL_LEAVE_QUOTA.Casual,
  medicalLeaveQuota: DEFAULT_ANNUAL_LEAVE_QUOTA.Medical,
  annualLeaveQuota: DEFAULT_ANNUAL_LEAVE_QUOTA.Annual,
  leaveApprovalRequired: true,

  // Payroll & Notifications
  payCycleDay: 30,
  reimbursementApprovalRequired: true,
  announcementNotifications: true,
  payrollNotifications: true,
  leaveDecisionNotifications: true,

  // Security & Environment (mandatoryAttendanceAudit is strictly locked ON)
  sessionTimeoutMinutes: 60,
  mandatoryAttendanceAudit: true,
};

/* Phase 5.1 — Departments metadata defaults (Session-only until Department model is approved) */
export function formatDepartmentCode(num) {
  return `DEP-${String(num).padStart(3, '0')}`;
}

export const INITIAL_DEPARTMENTS = [
  {
    id: 1,
    code: 'DEP-001',
    name: 'Engineering',
    headId: 1,
    description: 'Product development, QA, architecture, and platform maintenance.',
    budget: 1800000,
    status: 'Active',
  },
  {
    id: 2,
    code: 'DEP-002',
    name: 'Human Resources',
    headId: 3,
    description: 'Recruitment, onboarding, attendance policies, and employee relations.',
    budget: 650000,
    status: 'Active',
  },
  {
    id: 3,
    code: 'DEP-003',
    name: 'Sales',
    headId: 4,
    description: 'Client acquisition, revenue pipeline, and partner relationships.',
    budget: 950000,
    status: 'Active',
  },
  {
    id: 4,
    code: 'DEP-004',
    name: 'Finance',
    headId: 5,
    description: 'Accounting, payroll verification, invoicing, and budget controls.',
    budget: 1100000,
    status: 'Active',
  },
  {
    id: 5,
    code: 'DEP-005',
    name: 'Management',
    headId: null,
    description: 'Executive leadership, strategy, and cross-functional governance.',
    budget: 1200000,
    status: 'Active',
  },
  {
    id: 6,
    code: 'DEP-006',
    name: 'Operations',
    headId: null,
    description: 'Day-to-day facilities, vendor coordination, and internal workflows.',
    budget: 500000,
    status: 'Active',
  },
  {
    id: 7,
    code: 'DEP-007',
    name: 'Marketing',
    headId: null,
    description: 'Brand communications, campaigns, and product positioning.',
    budget: 700000,
    status: 'Active',
  },
  {
    id: 8,
    code: 'DEP-008',
    name: 'Other',
    headId: null,
    description: 'Miscellaneous or temporary cross-functional assignments.',
    budget: 0,
    status: 'Active',
  },
];

/* Phase 5.2 — Designations metadata defaults (Session-only until Designation model is approved) */
export const DESIGNATION_LEVEL_OPTIONS = [
  'Intern',
  'Junior',
  'Mid',
  'Senior',
  'Lead',
  'Manager',
  'Executive',
];

export function formatDesignationCode(num) {
  return `DES-${String(num).padStart(3, '0')}`;
}

export const INITIAL_DESIGNATIONS = [
  {
    id: 1,
    code: 'DES-001',
    name: 'Junior Software Developer',
    description: 'Builds and maintains frontend and backend application features under mentorship.',
    department: 'Engineering',
    level: 'Junior',
    minSalary: 25000,
    maxSalary: 40000,
    status: 'Active',
    createdAt: '2025-02-01',
  },
  {
    id: 2,
    code: 'DES-002',
    name: 'Developer',
    description: 'Designs, implements, and tests core product modules end to end.',
    department: 'Engineering',
    level: 'Mid',
    minSalary: 32000,
    maxSalary: 55000,
    status: 'Active',
    createdAt: '2025-02-01',
  },
  {
    id: 3,
    code: 'DES-003',
    name: 'Senior Software Developer',
    description: 'Leads architecture decisions, code reviews, and technical delivery.',
    department: 'Engineering',
    level: 'Senior',
    minSalary: 55000,
    maxSalary: 95000,
    status: 'Active',
    createdAt: '2025-02-10',
  },
  {
    id: 4,
    code: 'DES-004',
    name: 'HR Executive',
    description: 'Manages onboarding, employee records, attendance, and leave operations.',
    department: 'Human Resources',
    level: 'Mid',
    minSalary: 28000,
    maxSalary: 48000,
    status: 'Active',
    createdAt: '2025-02-05',
  },
  {
    id: 5,
    code: 'DES-005',
    name: 'Sales Executive',
    description: 'Handles client outreach, demos, proposals, and deal closures.',
    department: 'Sales',
    level: 'Mid',
    minSalary: 28000,
    maxSalary: 50000,
    status: 'Active',
    createdAt: '2025-02-05',
  },
  {
    id: 6,
    code: 'DES-006',
    name: 'Accounts Executive',
    description: 'Oversees bookkeeping, billing, reconciliations, and payroll verification.',
    department: 'Finance',
    level: 'Mid',
    minSalary: 35000,
    maxSalary: 75000,
    status: 'Active',
    createdAt: '2025-02-05',
  },
  {
    id: 7,
    code: 'DES-007',
    name: 'Managing Director',
    description: 'Executive oversight of strategy, finance, people, and company governance.',
    department: 'Management',
    level: 'Executive',
    minSalary: 60000,
    maxSalary: 180000,
    status: 'Active',
    createdAt: '2025-01-10',
  },
  {
    id: 8,
    code: 'DES-008',
    name: 'Operations Associate',
    description: 'Coordinates internal workflows, vendor follow-ups, and office operations.',
    department: 'Operations',
    level: 'Junior',
    minSalary: 22000,
    maxSalary: 38000,
    status: 'Active',
    createdAt: '2025-03-01',
  },
  {
    id: 9,
    code: 'DES-009',
    name: 'Marketing Executive',
    description: 'Executes campaigns, brand messaging, and collateral updates.',
    department: 'Marketing',
    level: 'Mid',
    minSalary: 26000,
    maxSalary: 46000,
    status: 'Active',
    createdAt: '2025-03-01',
  },
];

/* Phase 5.3 — User, Role & Permission Management defaults
 * NOTE: Backend RBAC enforces ONLY 3 system roles ('user', 'hr', 'admin') from schema.prisma.
 * Custom role definitions and granular module permissions are Session-only metadata
 * mapped explicitly to one of those 3 system roles until Role/Permission tables are approved.
 */
export const PERMISSION_MODULES = [
  'Dashboard',
  'Departments',
  'Designations',
  'Employee Management',
  'Attendance',
  'Leave Management',
  'Tasks & Projects',
  'Finance & Payroll',
  'Reports & Analytics',
  'Announcements',
  'Audit Logs',
  'User Management',
  'Settings',
];

export const PERMISSION_ACTIONS = [
  'View',
  'Create',
  'Edit',
  'Delete',
  'Approve',
  'Export',
  'Manage Access',
];

export const SYSTEM_ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin (Backend RBAC: admin)' },
  { value: 'hr', label: 'HR (Backend RBAC: hr)' },
  { value: 'user', label: 'Employee (Backend RBAC: user)' },
];

export function formatRoleCode(num) {
  return `ROL-${String(num).padStart(3, '0')}`;
}

function buildPresetPermissions(level) {
  const perms = {};
  PERMISSION_MODULES.forEach((mod) => {
    if (level === 'admin') {
      perms[mod] = [...PERMISSION_ACTIONS];
    } else if (level === 'read-only') {
      perms[mod] = ['View'];
    } else if (level === 'hr') {
      perms[mod] = ['User Management', 'Settings'].includes(mod)
        ? ['View']
        : ['Finance & Payroll'].includes(mod)
          ? ['View', 'Create', 'Edit', 'Export']
          : ['Audit Logs'].includes(mod)
            ? ['View']
            : ['View', 'Create', 'Edit', 'Approve', 'Export'];
    } else if (level === 'finance') {
      perms[mod] = ['Finance & Payroll', 'Reports & Analytics'].includes(mod)
        ? ['View', 'Create', 'Edit', 'Approve', 'Export']
        : ['Dashboard', 'Attendance', 'Employee Management', 'Announcements'].includes(mod)
          ? ['View']
          : [];
    } else if (level === 'manager') {
      perms[mod] = ['Dashboard', 'Attendance', 'Leave Management', 'Tasks & Projects'].includes(mod)
        ? ['View', 'Create', 'Edit', 'Approve']
        : ['Employee Management', 'Departments', 'Designations', 'Reports & Analytics', 'Announcements'].includes(mod)
          ? ['View']
          : [];
    } else {
      // employee
      perms[mod] = ['Dashboard', 'Attendance', 'Leave Management', 'Tasks & Projects'].includes(mod)
        ? ['View', 'Create']
        : mod === 'Announcements'
          ? ['View']
          : [];
    }
  });
  return perms;
}

export const PERMISSION_PRESETS = {
  'read-only': buildPresetPermissions('read-only'),
  operational: buildPresetPermissions('hr'),
  administrative: buildPresetPermissions('admin'),
};

export const INITIAL_CUSTOM_ROLES = [
  {
    id: 1,
    code: 'ROL-001',
    name: 'Managing Director',
    systemRole: 'admin',
    description: 'Executive oversight across all HRMS modules, finance, and governance.',
    status: 'Active',
    isSystem: true,
    createdAt: '2025-01-10',
    permissions: buildPresetPermissions('admin'),
  },
  {
    id: 2,
    code: 'ROL-002',
    name: 'Admin',
    systemRole: 'admin',
    description: 'Full administrative access to organisation configuration, users, and audits.',
    status: 'Active',
    isSystem: true,
    createdAt: '2025-01-10',
    permissions: buildPresetPermissions('admin'),
  },
  {
    id: 3,
    code: 'ROL-003',
    name: 'HR Manager',
    systemRole: 'hr',
    description: 'Leads HR operations, employee lifecycle, leave approvals, and payroll prep.',
    status: 'Active',
    isSystem: false,
    createdAt: '2025-02-01',
    permissions: buildPresetPermissions('hr'),
  },
  {
    id: 4,
    code: 'ROL-004',
    name: 'HR Executive',
    systemRole: 'hr',
    description: 'Manages daily onboarding, employee directory, attendance, and leave tracking.',
    status: 'Active',
    isSystem: true,
    createdAt: '2025-02-01',
    permissions: buildPresetPermissions('hr'),
  },
  {
    id: 5,
    code: 'ROL-005',
    name: 'Department Manager',
    systemRole: 'hr',
    description: 'Oversees team attendance, leave approvals, and task progress within department.',
    status: 'Active',
    isSystem: false,
    createdAt: '2025-02-15',
    permissions: buildPresetPermissions('manager'),
  },
  {
    id: 6,
    code: 'ROL-006',
    name: 'Finance Manager',
    systemRole: 'hr',
    description: 'Reviews payroll summaries, project milestones, payouts, and financial reports.',
    status: 'Active',
    isSystem: false,
    createdAt: '2025-02-15',
    permissions: buildPresetPermissions('finance'),
  },
  {
    id: 7,
    code: 'ROL-007',
    name: 'Employee',
    systemRole: 'user',
    description: 'Standard self-service portal access for attendance, leaves, tasks, and payslips.',
    status: 'Active',
    isSystem: true,
    createdAt: '2025-01-10',
    permissions: buildPresetPermissions('employee'),
  },
];

/* Supplemental illustrative last-login & default custom role label mapped to existing employees */
export const ADMIN_USER_META = {
  'Teenu S': { customRoleName: 'Employee', lastLogin: 'Today · 09:16 AM' },
  'Arun K': { customRoleName: 'Employee', lastLogin: 'Today · 09:49 AM' },
  'Sara R': { customRoleName: 'HR Executive', lastLogin: 'Today · 09:13 AM' },
  'Vikram K': { customRoleName: 'Employee', lastLogin: 'Dec 29 · 05:42 PM' },
  'Priya M': { customRoleName: 'Managing Director', lastLogin: 'Today · 08:59 AM' },
};

export const AUDIT_SEVERITY_OPTIONS = ['Information', 'Warning', 'Critical'];

export const AUDIT_MODULE_OPTIONS = [
  'Auth',
  'Security',
  'User & Roles',
  'Departments',
  'Designations',
  'Employees',
  'Attendance',
  'Leave',
  'Projects',
  'Finance',
  'Payroll',
  'Announcements',
  'Settings',
];

export const INITIAL_DEMO_AUDIT_LOGS = [
  {
    id: 'demo-audit-1',
    sortTs: Date.UTC(2026, 11, 30, 10, 45, 0),
    timestamp: '30/12/2026, 04:15:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Announcements',
    action: 'Published',
    target: 'Q1 Performance Review Cycle',
    entityType: 'Announcement',
    recordId: 'ANN-3',
    severity: 'Information',
    status: 'success',
    description: 'Published policy announcement for Employees audience',
    persistence: 'Session only',
  },
  {
    id: 'demo-audit-2',
    sortTs: Date.UTC(2026, 11, 30, 9, 20, 0),
    timestamp: '30/12/2026, 02:50:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Settings',
    action: 'Updated',
    target: 'Organisation settings',
    entityType: 'SystemSetting',
    recordId: 'SYS-CONFIG',
    severity: 'Warning',
    status: 'success',
    description: 'Updated shift grace minutes and leave notification preferences',
    persistence: 'Session only',
  },
  {
    id: 'demo-audit-3',
    sortTs: Date.UTC(2026, 11, 29, 12, 10, 0),
    timestamp: '29/12/2026, 05:40:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Security',
    action: 'Permissions Updated',
    target: 'Finance Manager (ROL-006)',
    entityType: 'RolePermission',
    recordId: 'ROL-006',
    severity: 'Critical',
    status: 'success',
    description: 'Updated role permission matrix for Finance & Payroll module',
    persistence: 'Session only',
  },
  {
    id: 'demo-audit-4',
    sortTs: Date.UTC(2026, 11, 29, 8, 5, 0),
    timestamp: '29/12/2026, 01:35:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Payroll',
    action: 'Payroll Run Created',
    target: 'December 2026 (2026-12)',
    entityType: 'PayrollRun',
    recordId: 'PR-2026-12',
    severity: 'Information',
    status: 'success',
    description: 'Created payroll run snapshot for active employees',
    persistence: 'Session only',
  },
  {
    id: 'demo-audit-5',
    sortTs: Date.UTC(2026, 11, 28, 11, 30, 0),
    timestamp: '28/12/2026, 05:00:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Leave',
    action: 'Approved',
    target: 'Arun K (Dec 30 – Dec 31)',
    entityType: 'LeaveRequest',
    recordId: 'LV-204',
    severity: 'Information',
    status: 'success',
    description: 'Approved annual leave request',
    persistence: 'Session only',
  },
  {
    id: 'demo-audit-6',
    sortTs: Date.UTC(2026, 11, 27, 7, 15, 0),
    timestamp: '27/12/2026, 12:45:00 pm',
    actor: 'Priya M',
    actorEmail: `admin@${BRAND.DEMO_DOMAIN}`,
    actorRole: 'admin',
    module: 'Departments',
    action: 'Created',
    target: 'Operations',
    entityType: 'Department',
    recordId: 'DEPT-006',
    severity: 'Information',
    status: 'success',
    description: 'Created department DEPT-006',
    persistence: 'Session only',
  },
];

export const ADMIN_MODULE_ROADMAP = [
  { key: 'overview', label: 'Admin Overview', path: '/app/admin/overview', phase: 1, ready: true },
  { key: 'employees', label: 'Employees', path: '/app/admin/employees', phase: 2, ready: true },
  { key: 'attendance', label: 'Attendance', path: '/app/admin/attendance', phase: 3, ready: true },
  { key: 'leaves', label: 'Leave Monitoring', path: '/app/admin/leaves', phase: 3, ready: true },
  { key: 'finance', label: 'Payroll & Finance', path: '/app/company', phase: 1, ready: true },
  { key: 'tasks', label: 'Task Board', path: '/app/tasks', phase: 1, ready: true },
  { key: 'reports', label: 'Reports & Analytics', path: '/app/admin/reports', phase: 4, ready: true },
  { key: 'audit', label: 'Audit / View Log', path: '/app/audit', phase: 1, ready: true },
  { key: 'departments', label: 'Departments', path: '/app/admin/departments', phase: 5, ready: true },
  { key: 'designations', label: 'Designations', path: '/app/admin/designations', phase: 5, ready: true },
  { key: 'roles', label: 'Users & Roles', path: '/app/admin/users', phase: 5, ready: true },
  { key: 'announcements', label: 'Announcements', path: '/app/admin/announcements', phase: 4, ready: true },
  { key: 'settings', label: 'System Settings', path: '/app/admin/settings', phase: 4, ready: true },
];
