const adminService = require('./admin.service');
const { writeAuditLog } = require('../../utils/audit');
const { hasPermissionKey } = require('../../middleware/permission.middleware');

async function getDashboard(_req, res) {
  const data = await adminService.getDashboardSummary();
  return res.json(data);
}

async function getProjects(_req, res) {
  const projects = await adminService.getAllProjects();
  return res.json({ projects });
}

async function patchMilestone(req, res) {
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Milestone status is required' });
  }
  const milestone = await adminService.updateMilestoneStatus(req.params.id, status);
  await writeAuditLog({
    req,
    module: 'Projects',
    action: 'Milestone Updated',
    target: milestone.title || `Milestone #${req.params.id}`,
    entityType: 'ProjectMilestone',
    recordId: milestone.id,
    description: `Milestone status updated to ${milestone.status}`,
    afterState: { status: milestone.status },
  });
  return res.json({ milestone });
}

async function getCompanyFinance(_req, res) {
  const summary = await adminService.getCompanyFinanceSummary();
  return res.json(summary);
}

async function getViewLogs(_req, res) {
  const logs = await adminService.getAttendanceViewLogs();
  return res.json({ logs });
}

async function getAuditLogs(req, res) {
  const data = await adminService.listAdminAuditLogs(req.query);
  const permissions = {
    view: hasPermissionKey(req.authContext, 'Audit Logs:View'),
    export: hasPermissionKey(req.authContext, 'Audit Logs:Export'),
  };
  return res.json({ ...data, permissions });
}

async function exportAuditLogs(req, res) {
  const data = await adminService.exportAdminAuditLogsCsv(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="zyra-system-audit-log.csv"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Export-Row-Count', String(data.rowCount));
  if (data.truncated) {
    res.setHeader('X-Export-Truncated', 'true');
  }
  return res.send(data.csv);
}

async function getAuditLog(req, res) {
  const data = await adminService.getAdminAuditLogById(req.params.id);
  return res.json(data);
}

async function getAnnouncements(req, res) {
  const data = await adminService.listAdminAnnouncements(req.query);
  const permissions = {
    view: hasPermissionKey(req.authContext, 'Announcements:View'),
    create: hasPermissionKey(req.authContext, 'Announcements:Create'),
    edit: hasPermissionKey(req.authContext, 'Announcements:Edit'),
    delete: hasPermissionKey(req.authContext, 'Announcements:Delete'),
  };
  return res.json({ ...data, permissions });
}

async function getAnnouncement(req, res) {
  const data = await adminService.getAdminAnnouncementById(req.params.id);
  return res.json(data);
}

async function postAnnouncement(req, res) {
  const data = await adminService.createAdminAnnouncement(req.body, req.user.id);
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: 'Created',
    target: data.announcement.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.announcement.id}`,
    description: `Created ${data.announcement.category} announcement (${data.announcement.status})`,
    afterState: data.announcement,
  });
  return res.status(201).json(data);
}

async function patchAnnouncement(req, res) {
  const data = await adminService.updateAdminAnnouncement(req.params.id, req.body, req.user.id);
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: 'Updated',
    target: data.announcement.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.announcement.id}`,
    description: `Updated announcement (${data.announcement.status})`,
    beforeState: data.before,
    afterState: data.announcement,
  });
  return res.json({ announcement: data.announcement });
}

async function postPublishAnnouncement(req, res) {
  const data = await adminService.publishAdminAnnouncement(req.params.id, req.user.id);
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: 'Published',
    target: data.announcement.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.announcement.id}`,
    description: 'Published announcement',
    beforeState: { status: data.before.status },
    afterState: { status: data.announcement.status },
  });
  return res.json({ announcement: data.announcement });
}

async function postArchiveAnnouncement(req, res) {
  const data = await adminService.archiveAdminAnnouncement(req.params.id, req.user.id);
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: 'Archived',
    target: data.announcement.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.announcement.id}`,
    description: 'Archived announcement',
    beforeState: { status: data.before.status },
    afterState: { status: data.announcement.status },
  });
  return res.json({ announcement: data.announcement });
}

async function patchPinAnnouncement(req, res) {
  const data = await adminService.togglePinAdminAnnouncement(
    req.params.id,
    req.user.id,
    req.body?.pinned
  );
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: data.announcement.pinned ? 'Pinned' : 'Unpinned',
    target: data.announcement.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.announcement.id}`,
    description: data.announcement.pinned ? 'Pinned announcement to top' : 'Unpinned announcement',
    beforeState: { pinned: data.before.pinned },
    afterState: { pinned: data.announcement.pinned },
  });
  return res.json({ announcement: data.announcement });
}

async function deleteAnnouncement(req, res) {
  const data = await adminService.deleteAdminAnnouncement(req.params.id);
  await writeAuditLog({
    req,
    module: 'Announcements',
    action: 'Deleted',
    target: data.before.title,
    entityType: 'Announcement',
    recordId: `ANN-${data.id}`,
    description: 'Deleted draft announcement',
    beforeState: data.before,
  });
  return res.json({ deleted: true, id: data.id });
}

async function getEmployees(req, res) {
  const employees = await adminService.listEmployees(req.query);
  return res.json({ employees });
}

async function getEmployee(req, res) {
  const employee = await adminService.getEmployeeById(req.params.id);
  return res.json({ employee });
}

async function postEmployee(req, res) {
  const employee = await adminService.createEmployee(req.body, req.authContext);
  await writeAuditLog({
    req,
    module: 'Employees',
    action: 'Created',
    target: employee.fullName,
    entityType: 'User',
    recordId: employee.employeeCode || employee.id,
    description: `Created employee ${employee.fullName} (${employee.department} / ${employee.designation})`,
    afterState: employee,
  });
  return res.status(201).json({ employee });
}

async function patchEmployee(req, res) {
  const before = await adminService.getEmployeeById(req.params.id);
  const employee = await adminService.updateEmployee(
    req.params.id,
    req.body,
    req.user.id,
    req.authContext
  );
  const roleChanged =
    before.role !== employee.role || before.customRoleId !== employee.customRoleId;
  await writeAuditLog({
    req,
    module: roleChanged ? 'User & Roles' : 'Employees',
    action: roleChanged ? 'User Role Changed' : 'Updated',
    target: `${employee.fullName} (${employee.employeeCode})`,
    entityType: 'User',
    recordId: employee.employeeCode || employee.id,
    description: roleChanged
      ? `Updated role from ${before.customRoleName || before.role} to ${employee.customRoleName || employee.role}`
      : `Updated employee details for ${employee.fullName}`,
    beforeState: before,
    afterState: employee,
  });
  return res.json({ employee });
}

async function patchEmployeeStatus(req, res) {
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Status is required' });
  }
  const before = await adminService.getEmployeeById(req.params.id);
  const employee = await adminService.updateEmployeeStatus(req.params.id, status, req.user.id);
  await writeAuditLog({
    req,
    module: status === 'Inactive' ? 'Security' : 'Employees',
    action: status === 'Inactive' ? 'Account Deactivated' : `Status: ${status}`,
    target: `${employee.fullName} (${employee.employeeCode})`,
    entityType: 'User',
    recordId: employee.employeeCode || employee.id,
    description:
      status === 'Inactive'
        ? 'Account deactivated and active server sessions revoked'
        : `Employment status updated to ${status}`,
    beforeState: { status: before.status, employmentStatus: before.employmentStatus },
    afterState: { status: employee.status, employmentStatus: employee.employmentStatus },
  });
  return res.json({ employee });
}

async function deleteEmployee(req, res) {
  const hard = req.query.hard === 'true';
  const before = await adminService.getEmployeeById(req.params.id);
  const result = await adminService.removeEmployee(req.params.id, req.user.id, hard);
  await writeAuditLog({
    req,
    module: 'Employees',
    action: hard ? 'Deleted' : 'Deactivated',
    target: `${before.fullName} (${before.employeeCode})`,
    entityType: 'User',
    recordId: before.employeeCode || before.id,
    description: hard
      ? 'Employee record permanently deleted'
      : 'Employee deactivated; active sessions revoked and history preserved',
    beforeState: { status: before.status, email: before.email },
  });
  return res.json(result);
}

async function getAttendance(req, res) {
  const data = await adminService.getAttendanceMonitoring(req.query);
  return res.json(data);
}

async function getAttendanceHistory(req, res) {
  const data = await adminService.getEmployeeAttendanceHistory(
    req.params.userId,
    req.user.id,
    req.query
  );
  return res.json(data);
}

async function getLeaves(req, res) {
  const leaves = await adminService.listAdminLeaves(req.query);
  return res.json({ leaves });
}

async function patchLeave(req, res) {
  const { status, remark = '' } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Leave status is required' });
  }
  const leave = await adminService.reviewAdminLeave(
    req.params.id,
    status,
    req.user.fullName,
    remark,
    req.user.id
  );
  await writeAuditLog({
    req,
    module: 'Leave',
    action: status,
    target: `${leave.employeeName} (${leave.dates})`,
    entityType: 'LeaveRequest',
    recordId: leave.id,
    description: remark
      ? `${status} leave request — "${String(remark).slice(0, 200)}"`
      : `${status} leave request`,
    afterState: {
      status: leave.status,
      reviewedBy: leave.reviewedBy,
      reviewedAt: leave.reviewedAt,
      days: leave.days,
      remark: leave.remark,
    },
  });
  return res.json({ leave });
}

async function getLeaveBalances(_req, res) {
  const balances = await adminService.getAdminLeaveBalances();
  return res.json({ balances });
}

async function getPayrollSummary(_req, res) {
  const data = await adminService.getAdminPayrollSummary();
  return res.json(data);
}

async function getPayments(_req, res) {
  const data = await adminService.listAdminPayments();
  return res.json(data);
}

async function patchPaymentStatus(req, res) {
  const { status, failureReason = '', note = '' } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Payment status is required' });
  }
  const payment = await adminService.updateAdminPaymentStatus(
    req.params.id,
    status,
    failureReason || note,
    req.user.id
  );
  await writeAuditLog({
    req,
    module: payment.type === 'Salary' ? 'Payroll' : 'Finance',
    action: `Payment ${payment.status}`,
    target: `${payment.name} (${payment.type})`,
    entityType: 'Payment',
    recordId: payment.id,
    description:
      payment.status === 'Failed'
        ? `${payment.type} payment marked Failed — "${payment.failureReason}"`
        : `${payment.type} payment marked ${payment.status}`,
    afterState: {
      status: payment.status,
      amount: payment.amount,
      ...(payment.failureReason ? { failureReason: payment.failureReason } : {}),
      ...(payment.retryCount ? { retryCount: payment.retryCount } : {}),
    },
  });
  return res.json({ payment });
}

async function getReportsOverview(req, res) {
  const data = await adminService.getReportsOverview(req.query);
  return res.json(data);
}

async function getReportsDepartments(_req, res) {
  const data = await adminService.getReportsDepartmentBreakdown();
  return res.json(data);
}

async function getDepartments(_req, res) {
  const data = await adminService.listAdminDepartments();
  return res.json(data);
}

async function postDepartment(req, res) {
  const data = await adminService.createAdminDepartment(req.body);
  await writeAuditLog({
    req,
    module: 'Departments',
    action: 'Created',
    target: data.department.name,
    entityType: 'Department',
    recordId: data.department.code,
    description: `Created department ${data.department.code}`,
    afterState: data.department,
  });
  return res.status(201).json(data);
}

async function patchDepartment(req, res) {
  const data = await adminService.updateAdminDepartment(req.params.id, req.body);
  await writeAuditLog({
    req,
    module: 'Departments',
    action: data.updatedUsers > 0 ? 'Renamed' : 'Updated',
    target: data.department.name,
    entityType: 'Department',
    recordId: data.department.code,
    description: `Updated department ${data.department.code} (${data.updatedUsers || 0} employee(s) synced)`,
    afterState: data.department,
  });
  return res.json(data);
}

async function patchDepartmentStatus(req, res) {
  const data = await adminService.updateAdminDepartmentStatus(req.params.id, req.body?.status);
  await writeAuditLog({
    req,
    module: 'Departments',
    action: `Status: ${data.department.status}`,
    target: data.department.name,
    entityType: 'Department',
    recordId: data.department.code,
    description: `Department status set to ${data.department.status}`,
    afterState: { status: data.department.status },
  });
  return res.json(data);
}

async function deleteDepartment(req, res) {
  const data = await adminService.deleteAdminDepartment(req.params.id);
  await writeAuditLog({
    req,
    module: 'Departments',
    action: 'Deleted',
    target: `Department #${req.params.id}`,
    entityType: 'Department',
    recordId: req.params.id,
    description: 'Deleted unused department',
  });
  return res.json(data);
}

async function patchRenameDepartment(req, res) {
  const { oldName, newName } = req.body;
  const result = await adminService.renameAdminDepartment(oldName, newName);
  await writeAuditLog({
    req,
    module: 'Departments',
    action: 'Renamed',
    target: `${oldName} → ${newName}`,
    entityType: 'Department',
    description: `Renamed department (${result.updatedUsers || 0} employee(s), ${result.updatedInvites || 0} invite(s) synced)`,
    beforeState: { name: oldName },
    afterState: { name: newName },
  });
  return res.json(result);
}

async function getDesignations(_req, res) {
  const data = await adminService.listAdminDesignations();
  return res.json(data);
}

async function postDesignation(req, res) {
  const data = await adminService.createAdminDesignation(req.body);
  await writeAuditLog({
    req,
    module: 'Designations',
    action: 'Created',
    target: `${data.designation.name} (${data.designation.department})`,
    entityType: 'Designation',
    recordId: data.designation.code,
    description: `Created designation ${data.designation.code}`,
    afterState: data.designation,
  });
  return res.status(201).json(data);
}

async function patchDesignation(req, res) {
  const data = await adminService.updateAdminDesignation(req.params.id, req.body);
  await writeAuditLog({
    req,
    module: 'Designations',
    action: data.updatedUsers > 0 ? 'Renamed' : 'Updated',
    target: `${data.designation.name} (${data.designation.department})`,
    entityType: 'Designation',
    recordId: data.designation.code,
    description: `Updated designation ${data.designation.code}`,
    afterState: data.designation,
  });
  return res.json(data);
}

async function patchDesignationStatus(req, res) {
  const data = await adminService.updateAdminDesignationStatus(req.params.id, req.body?.status);
  await writeAuditLog({
    req,
    module: 'Designations',
    action: `Status: ${data.designation.status}`,
    target: `${data.designation.name} (${data.designation.department})`,
    entityType: 'Designation',
    recordId: data.designation.code,
    description: `Designation status set to ${data.designation.status}`,
    afterState: { status: data.designation.status },
  });
  return res.json(data);
}

async function deleteDesignation(req, res) {
  const data = await adminService.deleteAdminDesignation(req.params.id);
  await writeAuditLog({
    req,
    module: 'Designations',
    action: 'Deleted',
    target: `Designation #${req.params.id}`,
    entityType: 'Designation',
    recordId: req.params.id,
    description: 'Deleted unused designation',
  });
  return res.json(data);
}

async function patchRenameDesignation(req, res) {
  const result = await adminService.renameAdminDesignation(req.body);
  await writeAuditLog({
    req,
    module: 'Designations',
    action: 'Renamed',
    target: `${req.body?.oldName} → ${req.body?.newName}`,
    entityType: 'Designation',
    description: `Renamed/moved designation (${result.updatedUsers || 0} employee(s) synced)`,
    beforeState: { name: req.body?.oldName, department: req.body?.oldDepartment },
    afterState: { name: req.body?.newName, department: req.body?.newDepartment },
  });
  return res.json(result);
}

async function getUsers(req, res) {
  const data = await adminService.listAdminUsers(req.query);
  return res.json(data);
}

async function postUserResetPassword(req, res) {
  const data = await adminService.requestAdminUserPasswordReset(req.params.id);
  await writeAuditLog({
    req,
    module: 'Security',
    action: 'Password Reset Requested',
    target: `User #${req.params.id}`,
    entityType: 'PasswordResetToken',
    recordId: req.params.id,
    description: data.emailSent
      ? 'Admin requested password reset email (sent via SMTP)'
      : `Admin created password reset token; email not sent (${data.deliveryStatus})`,
    metadata: { emailSent: data.emailSent, deliveryStatus: data.deliveryStatus },
  });
  return res.json(data);
}

async function getUserSessions(req, res) {
  const data = await adminService.listAdminUserSessions(req.params.id);
  return res.json(data);
}

async function deleteSession(req, res) {
  const data = await adminService.revokeAdminSession(req.params.sessionId, req.user.id);
  await writeAuditLog({
    req,
    module: 'Security',
    action: 'Session Revoked',
    target: `User #${data.userId}`,
    entityType: 'UserSession',
    recordId: String(req.params.sessionId).slice(0, 8),
    description: 'Admin revoked an active user session',
  });
  return res.json(data);
}

async function postRevokeAllUserSessions(req, res) {
  const data = await adminService.revokeAllAdminUserSessions(req.params.id, req.user.id);
  await writeAuditLog({
    req,
    module: 'Security',
    action: 'Sessions Revoked',
    target: `User #${req.params.id}`,
    entityType: 'UserSession',
    recordId: req.params.id,
    description: `Admin revoked ${data.revokedCount} active session(s)`,
    metadata: { revokedCount: data.revokedCount },
  });
  return res.json(data);
}

async function getInvitations(_req, res) {
  const data = await adminService.listAdminInvitations();
  return res.json(data);
}

async function postInvitation(req, res) {
  const data = await adminService.createAdminInvitation(req.body, req.user.id, req.authContext);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Invitation Created',
    target: data.invitation.email,
    entityType: 'Invitation',
    recordId: data.invitation.id,
    description: `Invited ${data.invitation.email} as ${data.invitation.access}`,
    afterState: data.invitation,
  });
  return res.status(201).json(data);
}

async function getRoles(_req, res) {
  const data = await adminService.listAdminRoles();
  return res.json(data);
}

async function postRole(req, res) {
  const data = await adminService.createAdminRole(req.body, req.authContext);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Role Created',
    target: `${data.role.name} (${data.role.code})`,
    entityType: 'RoleDefinition',
    recordId: data.role.code,
    description: `Created role mapped to ${data.role.systemRole}`,
    afterState: { code: data.role.code, name: data.role.name, systemRole: data.role.systemRole, totalPermCount: data.role.totalPermCount },
  });
  return res.status(201).json(data);
}

async function patchRole(req, res) {
  const data = await adminService.updateAdminRole(req.params.id, req.body, req.authContext);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Role Updated',
    target: `${data.role.name} (${data.role.code})`,
    entityType: 'RoleDefinition',
    recordId: data.role.code,
    description: 'Updated role metadata and/or permissions',
    afterState: { code: data.role.code, name: data.role.name, systemRole: data.role.systemRole, status: data.role.status, totalPermCount: data.role.totalPermCount },
  });
  return res.json(data);
}

async function patchRoleStatus(req, res) {
  const data = await adminService.updateAdminRoleStatus(req.params.id, req.body?.status);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: `Role ${data.role.status}`,
    target: `${data.role.name} (${data.role.code})`,
    entityType: 'RoleDefinition',
    recordId: data.role.code,
    description: `Role status changed to ${data.role.status}`,
    afterState: { status: data.role.status },
  });
  return res.json(data);
}

async function patchRolePermissions(req, res) {
  const data = await adminService.updateAdminRolePermissions(
    req.params.id,
    req.body?.permissions,
    req.authContext
  );
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Permissions Updated',
    target: `${data.role.name} (${data.role.code})`,
    entityType: 'RolePermission',
    recordId: data.role.code,
    description: `Updated permission matrix (${data.role.totalPermCount} grants)`,
    afterState: { totalPermCount: data.role.totalPermCount, permissions: data.role.permissions },
  });
  return res.json(data);
}

async function deleteRole(req, res) {
  const data = await adminService.deleteAdminRole(req.params.id);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Role Deleted',
    target: `Role #${req.params.id}`,
    entityType: 'RoleDefinition',
    recordId: req.params.id,
    description: 'Deleted unused custom role',
  });
  return res.json(data);
}

async function getPermissions(_req, res) {
  const data = await adminService.listAdminPermissions();
  return res.json(data);
}

async function deleteInvitation(req, res) {
  const data = await adminService.revokeAdminInvitation(req.params.id);
  await writeAuditLog({
    req,
    module: 'User & Roles',
    action: 'Invitation Revoked',
    target: `Invitation #${req.params.id}`,
    entityType: 'Invitation',
    recordId: req.params.id,
    description: 'Pending invitation revoked/deleted',
  });
  return res.json(data);
}

module.exports = {
  getDashboard,
  getProjects,
  patchMilestone,
  getCompanyFinance,
  getViewLogs,
  getAuditLogs,
  exportAuditLogs,
  getAuditLog,
  getAnnouncements,
  getAnnouncement,
  postAnnouncement,
  patchAnnouncement,
  postPublishAnnouncement,
  postArchiveAnnouncement,
  patchPinAnnouncement,
  deleteAnnouncement,
  getEmployees,
  getEmployee,
  postEmployee,
  patchEmployee,
  patchEmployeeStatus,
  deleteEmployee,
  getAttendance,
  getAttendanceHistory,
  getLeaves,
  patchLeave,
  getLeaveBalances,
  getPayrollSummary,
  getPayments,
  patchPaymentStatus,
  getReportsOverview,
  getReportsDepartments,
  getDepartments,
  postDepartment,
  patchDepartment,
  patchDepartmentStatus,
  deleteDepartment,
  patchRenameDepartment,
  getDesignations,
  postDesignation,
  patchDesignation,
  patchDesignationStatus,
  deleteDesignation,
  patchRenameDesignation,
  getUsers,
  getRoles,
  postRole,
  patchRole,
  patchRoleStatus,
  patchRolePermissions,
  deleteRole,
  getPermissions,
  postUserResetPassword,
  getUserSessions,
  deleteSession,
  postRevokeAllUserSessions,
  getInvitations,
  postInvitation,
  deleteInvitation,
};
