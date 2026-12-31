const phase7Service = require('./adminPhase7.service');
const adminService = require('./admin.service');
const { writeAuditLog } = require('../../utils/audit');
const { hasPermissionKey } = require('../../middleware/permission.middleware');

// ---------------------------------------------------------------------------
// System Settings
// ---------------------------------------------------------------------------
async function getSystemSettings(req, res) {
  const data = await phase7Service.getAdminSystemSettings();
  const permissions = {
    view: hasPermissionKey(req.authContext, 'Settings:View'),
    edit: hasPermissionKey(req.authContext, 'Settings:Edit'),
  };
  return res.json({ ...data, permissions });
}

async function putSystemSettings(req, res) {
  const data = await phase7Service.updateAdminSystemSettings(req.body, req.user.id);
  const changedFields = Array.isArray(data.changedFields) ? data.changedFields : [];
  const changedCategories = Array.isArray(data.changedCategories) ? data.changedCategories : [];
  const description = changedFields.length
    ? `Updated ${changedCategories.join(', ')}: ${changedFields.slice(0, 6).join(', ')}${changedFields.length > 6 ? ` (+${changedFields.length - 6} more)` : ''}`
    : 'Reviewed persisted system settings (no values changed)';
  await writeAuditLog({
    req,
    module: 'Settings',
    action: 'Updated',
    target: data.settings.organizationName || 'Organisation settings',
    entityType: 'SystemSetting',
    recordId: 'SYS-CONFIG',
    description,
    beforeState: data.before,
    afterState: data.settings,
    metadata: { changedFields, changedCategories },
  });
  return res.json({ settings: data.settings });
}

async function postResetSystemSettings(req, res) {
  const data = await phase7Service.resetAdminSystemSettings(req.user.id);
  await writeAuditLog({
    req,
    module: 'Settings',
    action: 'Reset',
    target: data.settings.organizationName || 'Organisation settings',
    entityType: 'SystemSetting',
    recordId: 'SYS-CONFIG',
    description: 'Reset system settings to safe application defaults',
    beforeState: data.before,
    afterState: data.settings,
  });
  return res.json({ settings: data.settings });
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------
async function getExpenses(req, res) {
  const data = await phase7Service.listAdminExpenses(req.query);
  const permissions = {
    view: hasPermissionKey(req.authContext, 'Finance & Payroll:View'),
    create: hasPermissionKey(req.authContext, 'Finance & Payroll:Create'),
    edit: hasPermissionKey(req.authContext, 'Finance & Payroll:Edit'),
    approve: hasPermissionKey(req.authContext, 'Finance & Payroll:Approve'),
  };
  return res.json({ ...data, permissions });
}

async function getExpense(req, res) {
  const data = await phase7Service.getAdminExpenseById(req.params.id);
  return res.json(data);
}

async function postExpense(req, res) {
  const data = await phase7Service.createAdminExpense(req.body, req.user.id);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Created',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: `Created ${data.expense.category} expense (${data.expense.status}) for ₹${data.expense.amount}`,
    afterState: data.expense,
  });
  return res.status(201).json(data);
}

async function patchExpense(req, res) {
  const data = await phase7Service.updateAdminExpense(req.params.id, req.body);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Updated',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: `Updated expense details (₹${data.expense.amount})`,
    beforeState: data.before,
    afterState: data.expense,
  });
  return res.json({ expense: data.expense });
}

async function postSubmitExpense(req, res) {
  const data = await phase7Service.transitionExpenseStatus(req.params.id, 'Pending', req.user.id);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Submitted',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: 'Submitted draft expense for approval',
    beforeState: { status: data.before.status },
    afterState: { status: data.expense.status },
  });
  return res.json({ expense: data.expense });
}

async function postApproveExpense(req, res) {
  const data = await phase7Service.transitionExpenseStatus(req.params.id, 'Approved', req.user.id);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Approved',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: `Approved expense of ₹${data.expense.amount}`,
    beforeState: { status: data.before.status },
    afterState: { status: data.expense.status, approvedById: data.expense.approvedById },
  });
  return res.json({ expense: data.expense });
}

async function postRejectExpense(req, res) {
  const reason = req.body?.rejectionReason ?? req.body?.reason ?? '';
  const data = await phase7Service.transitionExpenseStatus(
    req.params.id,
    'Rejected',
    req.user.id,
    reason
  );
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Rejected',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: `Rejected expense — "${data.expense.rejectionReason}"`,
    beforeState: { status: data.before.status },
    afterState: { status: data.expense.status, rejectionReason: data.expense.rejectionReason },
  });
  return res.json({ expense: data.expense });
}

async function postMarkExpensePaid(req, res) {
  const data = await phase7Service.transitionExpenseStatus(req.params.id, 'Paid', req.user.id);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Expense Paid',
    target: data.expense.title,
    entityType: 'Expense',
    recordId: `EXP-${data.expense.id}`,
    description: `Marked approved expense of ₹${data.expense.amount} as Paid`,
    beforeState: { status: data.before.status },
    afterState: { status: data.expense.status },
  });
  return res.json({ expense: data.expense });
}

// ---------------------------------------------------------------------------
// Payroll Runs
// ---------------------------------------------------------------------------
async function getPayrollRuns(_req, res) {
  const data = await phase7Service.listAdminPayrollRuns();
  return res.json(data);
}

async function getPayrollRun(req, res) {
  const data = await phase7Service.getAdminPayrollRunById(req.params.id);
  return res.json(data);
}

async function postPayrollRun(req, res) {
  const data = await phase7Service.createAdminPayrollRun(req.body, req.user.id);
  await writeAuditLog({
    req,
    module: 'Payroll',
    action: 'Payroll Run Created',
    target: `${data.run.monthLabel} (${data.run.period})`,
    entityType: 'PayrollRun',
    recordId: `PR-${data.run.period}`,
    description: `Created payroll run for ${data.run.employeeCount} employees (net ₹${data.run.netTotal})`,
    afterState: {
      period: data.run.period,
      employeeCount: data.run.employeeCount,
      grossTotal: data.run.grossTotal,
      deductionsTotal: data.run.deductionsTotal,
      netTotal: data.run.netTotal,
      status: data.run.status,
    },
  });
  return res.status(201).json(data);
}

async function patchPayrollRunStatus(req, res) {
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error: 'Payroll run status is required.' });
  const data = await phase7Service.updateAdminPayrollRunStatus(req.params.id, status, req.user.id);
  await writeAuditLog({
    req,
    module: 'Payroll',
    action: `Payroll Run ${data.run.status}`,
    target: `${data.run.monthLabel} (${data.run.period})`,
    entityType: 'PayrollRun',
    recordId: `PR-${data.run.period}`,
    description: `Payroll run transitioned from ${data.before.status} to ${data.run.status}`,
    beforeState: { status: data.before.status },
    afterState: { status: data.run.status },
  });
  return res.json({ run: data.run });
}

// ---------------------------------------------------------------------------
// Failed Payments
// ---------------------------------------------------------------------------
async function getFailedPayments(req, res) {
  const data = await phase7Service.listFailedPayments(req.query);
  return res.json(data);
}

async function postRetryPayment(req, res) {
  const data = await phase7Service.retryAdminPayment(req.params.id, req.body?.note, req.user.id);
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Payment Retried',
    target: `${data.payment.name} (${data.payment.type})`,
    entityType: 'Payment',
    recordId: `PAY-${data.payment.id}`,
    description: `Queued failed payment for retry (attempt #${data.payment.retryCount})`,
    beforeState: { status: data.before.status, retryCount: data.before.retryCount },
    afterState: { status: data.payment.status, retryCount: data.payment.retryCount },
  });
  return res.json({ payment: data.payment });
}

async function postResolvePayment(req, res) {
  const data = await phase7Service.resolveAdminPayment(
    req.params.id,
    req.body?.resolutionNote ?? req.body?.note,
    req.user.id
  );
  await writeAuditLog({
    req,
    module: 'Finance',
    action: 'Payment Resolved',
    target: `${data.payment.name} (${data.payment.type})`,
    entityType: 'Payment',
    recordId: `PAY-${data.payment.id}`,
    description: `Resolved payment as Paid — ${data.payment.resolutionNote}`,
    beforeState: { status: data.before.status },
    afterState: { status: data.payment.status, resolutionNote: data.payment.resolutionNote },
  });
  return res.json({ payment: data.payment });
}

// ---------------------------------------------------------------------------
// Project Documents
// ---------------------------------------------------------------------------
async function getProjectDocuments(req, res) {
  const data = await phase7Service.listProjectDocuments(req.params.projectId);
  return res.json(data);
}

async function postProjectDocument(req, res) {
  const data = await phase7Service.uploadProjectDocument(
    req.params.projectId,
    req.file,
    req.body?.milestoneId,
    req.user.id
  );
  await writeAuditLog({
    req,
    module: 'Projects',
    action: 'Document Uploaded',
    target: `${data.projectName} · ${data.document.originalName}`,
    entityType: 'ProjectDocument',
    recordId: `DOC-${data.document.id}`,
    description: `Uploaded ${data.document.sizeLabel} document (${data.document.mimeType})`,
    afterState: {
      id: data.document.id,
      projectId: data.document.projectId,
      milestoneId: data.document.milestoneId,
      originalName: data.document.originalName,
      sizeBytes: data.document.sizeBytes,
      mimeType: data.document.mimeType,
    },
  });
  return res.status(201).json({ document: data.document });
}

async function downloadProjectDocument(req, res) {
  const data = await phase7Service.getProjectDocumentForDownload(req.params.documentId);
  const safeHeaderName = String(data.originalName || 'document').replace(/["\r\n]/g, '_');
  res.setHeader('Content-Type', data.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeHeaderName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(data.fullPath);
}

async function deleteProjectDocument(req, res) {
  const data = await phase7Service.deleteProjectDocument(req.params.documentId);
  await writeAuditLog({
    req,
    module: 'Projects',
    action: 'Document Deleted',
    target: `${data.projectName} · ${data.before.originalName}`,
    entityType: 'ProjectDocument',
    recordId: `DOC-${data.id}`,
    description: 'Deleted project document metadata and stored file',
    beforeState: {
      id: data.before.id,
      projectId: data.before.projectId,
      originalName: data.before.originalName,
      sizeBytes: data.before.sizeBytes,
    },
  });
  return res.json({ deleted: true, id: data.id });
}

// ---------------------------------------------------------------------------
// Leave Details Update & Cancellation
// ---------------------------------------------------------------------------
async function patchLeaveDetails(req, res) {
  const data = await adminService.updateAdminLeaveDetails(req.params.id, req.body);
  await writeAuditLog({
    req,
    module: 'Leave',
    action: 'Leave Updated',
    target: `${data.leave.employeeName} (${data.leave.dates})`,
    entityType: 'LeaveRequest',
    recordId: `LV-${data.leave.id}`,
    description: `Updated leave details (${data.leave.leaveType}, ${data.leave.days} day(s))`,
    beforeState: {
      leaveType: data.before.leaveType,
      dates: data.before.dates,
      days: data.before.days,
      startDate: data.before.startDate,
      endDate: data.before.endDate,
    },
    afterState: {
      leaveType: data.leave.leaveType,
      dates: data.leave.dates,
      days: data.leave.days,
      startDate: data.leave.startDate,
      endDate: data.leave.endDate,
    },
  });
  return res.json({ leave: data.leave });
}

async function postCancelLeave(req, res) {
  const reason = req.body?.reason ?? req.body?.cancellationReason ?? '';
  const leave = await adminService.reviewAdminLeave(
    req.params.id,
    'Cancelled',
    req.user.fullName,
    reason,
    req.user.id
  );
  await writeAuditLog({
    req,
    module: 'Leave',
    action: 'Cancelled',
    target: `${leave.employeeName} (${leave.dates})`,
    entityType: 'LeaveRequest',
    recordId: `LV-${leave.id}`,
    description: reason ? `Cancelled leave — "${String(reason).slice(0, 200)}"` : 'Cancelled leave request',
    afterState: { status: leave.status, cancelledAt: leave.cancelledAt },
  });
  return res.json({ leave });
}

module.exports = {
  getSystemSettings,
  putSystemSettings,
  postResetSystemSettings,
  getExpenses,
  getExpense,
  postExpense,
  patchExpense,
  postSubmitExpense,
  postApproveExpense,
  postRejectExpense,
  postMarkExpensePaid,
  getPayrollRuns,
  getPayrollRun,
  postPayrollRun,
  patchPayrollRunStatus,
  getFailedPayments,
  postRetryPayment,
  postResolvePayment,
  getProjectDocuments,
  postProjectDocument,
  downloadProjectDocument,
  deleteProjectDocument,
  patchLeaveDetails,
  postCancelLeave,
};
