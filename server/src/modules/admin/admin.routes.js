const express = require('express');
const multer = require('multer');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/permission.middleware');
const { MAX_DOCUMENT_BYTES } = require('../../utils/fileStorage');
const adminController = require('./admin.controller');
const phase7Controller = require('./adminPhase7.controller');

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
});

function handleSingleDocUpload(req, res, next) {
  docUpload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File must be smaller than 10 MB.' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed.' });
  });
}

const router = express.Router();
router.use(authMiddleware);

router.get('/dashboard', requirePermission('Dashboard', 'View'), asyncHandler(adminController.getDashboard));

router.get('/employees', requirePermission('Employee Management', 'View'), asyncHandler(adminController.getEmployees));
router.get('/employees/:id', requirePermission('Employee Management', 'View'), asyncHandler(adminController.getEmployee));
router.post('/employees', requirePermission('Employee Management', 'Create'), asyncHandler(adminController.postEmployee));
router.patch('/employees/:id', requirePermission('Employee Management', 'Edit'), asyncHandler(adminController.patchEmployee));
router.patch('/employees/:id/status', requirePermission('Employee Management', 'Edit'), asyncHandler(adminController.patchEmployeeStatus));
router.delete('/employees/:id', requirePermission('Employee Management', 'Delete'), asyncHandler(adminController.deleteEmployee));

router.get('/departments', requirePermission('Departments', 'View'), asyncHandler(adminController.getDepartments));
router.post('/departments', requirePermission('Departments', 'Create'), asyncHandler(adminController.postDepartment));
router.patch('/departments/rename', requirePermission('Departments', 'Edit'), asyncHandler(adminController.patchRenameDepartment));
router.patch('/departments/:id/status', requirePermission('Departments', 'Edit'), asyncHandler(adminController.patchDepartmentStatus));
router.patch('/departments/:id', requirePermission('Departments', 'Edit'), asyncHandler(adminController.patchDepartment));
router.delete('/departments/:id', requirePermission('Departments', 'Delete'), asyncHandler(adminController.deleteDepartment));

router.get('/designations', requirePermission('Designations', 'View'), asyncHandler(adminController.getDesignations));
router.post('/designations', requirePermission('Designations', 'Create'), asyncHandler(adminController.postDesignation));
router.patch('/designations/rename', requirePermission('Designations', 'Edit'), asyncHandler(adminController.patchRenameDesignation));
router.patch('/designations/:id/status', requirePermission('Designations', 'Edit'), asyncHandler(adminController.patchDesignationStatus));
router.patch('/designations/:id', requirePermission('Designations', 'Edit'), asyncHandler(adminController.patchDesignation));
router.delete('/designations/:id', requirePermission('Designations', 'Delete'), asyncHandler(adminController.deleteDesignation));

router.get('/users', requirePermission('User Management', 'View'), asyncHandler(adminController.getUsers));
router.get('/users/:id', requirePermission('User Management', 'View'), asyncHandler(adminController.getEmployee));
router.patch('/users/:id', requirePermission('User Management', 'Edit'), asyncHandler(adminController.patchEmployee));
router.patch('/users/:id/status', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.patchEmployeeStatus));
router.get('/users/:id/sessions', requirePermission('User Management', 'View'), asyncHandler(adminController.getUserSessions));
router.post('/users/:id/sessions/revoke-all', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.postRevokeAllUserSessions));
router.delete('/sessions/:sessionId', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.deleteSession));
router.post('/users/:id/reset-password', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.postUserResetPassword));

router.get('/roles', requirePermission('User Management', 'View'), asyncHandler(adminController.getRoles));
router.post('/roles', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.postRole));
router.patch('/roles/:id/permissions', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.patchRolePermissions));
router.patch('/roles/:id/status', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.patchRoleStatus));
router.patch('/roles/:id', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.patchRole));
router.delete('/roles/:id', requirePermission('User Management', 'Manage Access'), asyncHandler(adminController.deleteRole));

router.get('/permissions', requirePermission('User Management', 'View'), asyncHandler(adminController.getPermissions));

router.get('/invitations', requirePermission('User Management', 'View'), asyncHandler(adminController.getInvitations));
router.post('/invitations', requirePermission('User Management', 'Create'), asyncHandler(adminController.postInvitation));
router.delete('/invitations/:id', requirePermission('User Management', 'Delete'), asyncHandler(adminController.deleteInvitation));

router.get('/attendance', requirePermission('Attendance', 'View'), asyncHandler(adminController.getAttendance));
router.get('/attendance/:userId/history', requirePermission('Attendance', 'View'), asyncHandler(adminController.getAttendanceHistory));

router.get('/leaves/balances', requirePermission('Leave Management', 'View'), asyncHandler(adminController.getLeaveBalances));
router.get('/leaves', requirePermission('Leave Management', 'View'), asyncHandler(adminController.getLeaves));
router.patch('/leaves/:id/details', requirePermission('Leave Management', 'Edit'), asyncHandler(phase7Controller.patchLeaveDetails));
router.post('/leaves/:id/cancel', requirePermission('Leave Management', 'Approve'), asyncHandler(phase7Controller.postCancelLeave));
router.patch('/leaves/:id', requirePermission('Leave Management', 'Approve'), asyncHandler(adminController.patchLeave));

router.get('/payroll-summary', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getPayrollSummary));
router.get('/payroll-runs', requirePermission('Finance & Payroll', 'View'), asyncHandler(phase7Controller.getPayrollRuns));
router.get('/payroll-runs/:id', requirePermission('Finance & Payroll', 'View'), asyncHandler(phase7Controller.getPayrollRun));
router.post('/payroll-runs', requirePermission('Finance & Payroll', 'Create'), asyncHandler(phase7Controller.postPayrollRun));
router.patch('/payroll-runs/:id/status', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.patchPayrollRunStatus));

router.get('/payments/failed', requirePermission('Finance & Payroll', 'View'), asyncHandler(phase7Controller.getFailedPayments));
router.get('/payments', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getPayments));
router.post('/payments/:id/retry', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.postRetryPayment));
router.post('/payments/:id/resolve', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.postResolvePayment));
router.patch('/payments/:id/status', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(adminController.patchPaymentStatus));

router.get('/expenses', requirePermission('Finance & Payroll', 'View'), asyncHandler(phase7Controller.getExpenses));
router.get('/expenses/:id', requirePermission('Finance & Payroll', 'View'), asyncHandler(phase7Controller.getExpense));
router.post('/expenses', requirePermission('Finance & Payroll', 'Create'), asyncHandler(phase7Controller.postExpense));
router.patch('/expenses/:id', requirePermission('Finance & Payroll', 'Edit'), asyncHandler(phase7Controller.patchExpense));
router.post('/expenses/:id/submit', requirePermission('Finance & Payroll', 'Edit'), asyncHandler(phase7Controller.postSubmitExpense));
router.post('/expenses/:id/approve', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.postApproveExpense));
router.post('/expenses/:id/reject', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.postRejectExpense));
router.post('/expenses/:id/mark-paid', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(phase7Controller.postMarkExpensePaid));

router.get('/settings', requirePermission('Settings', 'View'), asyncHandler(phase7Controller.getSystemSettings));
router.put('/settings', requirePermission('Settings', 'Edit'), asyncHandler(phase7Controller.putSystemSettings));
router.post('/settings/reset', requirePermission('Settings', 'Edit'), asyncHandler(phase7Controller.postResetSystemSettings));

router.get('/reports/overview', requirePermission('Reports & Analytics', 'View'), asyncHandler(adminController.getReportsOverview));
router.get('/reports/departments', requirePermission('Reports & Analytics', 'View'), asyncHandler(adminController.getReportsDepartments));

router.get('/projects', requirePermission('Tasks & Projects', 'View'), asyncHandler(adminController.getProjects));
router.get('/projects/:projectId/documents', requirePermission('Tasks & Projects', 'View'), asyncHandler(phase7Controller.getProjectDocuments));
router.post('/projects/:projectId/documents', requirePermission('Finance & Payroll', 'Edit'), handleSingleDocUpload, asyncHandler(phase7Controller.postProjectDocument));
router.get('/documents/:documentId/download', requirePermission('Tasks & Projects', 'View'), asyncHandler(phase7Controller.downloadProjectDocument));
router.delete('/documents/:documentId', requirePermission('Finance & Payroll', 'Delete'), asyncHandler(phase7Controller.deleteProjectDocument));
router.patch('/milestones/:id', requirePermission('Finance & Payroll', 'Edit'), asyncHandler(adminController.patchMilestone));
router.get('/company-finance', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getCompanyFinance));
router.get('/announcements', requirePermission('Announcements', 'View'), asyncHandler(adminController.getAnnouncements));
router.get('/announcements/:id', requirePermission('Announcements', 'View'), asyncHandler(adminController.getAnnouncement));
router.post('/announcements', requirePermission('Announcements', 'Create'), asyncHandler(adminController.postAnnouncement));
router.patch('/announcements/:id/pin', requirePermission('Announcements', 'Edit'), asyncHandler(adminController.patchPinAnnouncement));
router.post('/announcements/:id/publish', requirePermission('Announcements', 'Edit'), asyncHandler(adminController.postPublishAnnouncement));
router.post('/announcements/:id/archive', requirePermission('Announcements', 'Edit'), asyncHandler(adminController.postArchiveAnnouncement));
router.patch('/announcements/:id', requirePermission('Announcements', 'Edit'), asyncHandler(adminController.patchAnnouncement));
router.delete('/announcements/:id', requirePermission('Announcements', 'Delete'), asyncHandler(adminController.deleteAnnouncement));

router.get('/audit-logs', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getAuditLogs));
router.get('/audit-logs/export', requirePermission('Audit Logs', 'Export'), asyncHandler(adminController.exportAuditLogs));
router.get('/audit-logs/:id', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getAuditLog));
router.get('/view-logs', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getViewLogs));

module.exports = router;
