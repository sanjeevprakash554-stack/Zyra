const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/permission.middleware');
const adminController = require('./admin.controller');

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
router.patch('/leaves/:id', requirePermission('Leave Management', 'Approve'), asyncHandler(adminController.patchLeave));

router.get('/payroll-summary', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getPayrollSummary));
router.get('/payments', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getPayments));
router.patch('/payments/:id/status', requirePermission('Finance & Payroll', 'Approve'), asyncHandler(adminController.patchPaymentStatus));

router.get('/reports/overview', requirePermission('Reports & Analytics', 'View'), asyncHandler(adminController.getReportsOverview));
router.get('/reports/departments', requirePermission('Reports & Analytics', 'View'), asyncHandler(adminController.getReportsDepartments));

router.get('/projects', requirePermission('Tasks & Projects', 'View'), asyncHandler(adminController.getProjects));
router.patch('/milestones/:id', requirePermission('Finance & Payroll', 'Edit'), asyncHandler(adminController.patchMilestone));
router.get('/company-finance', requirePermission('Finance & Payroll', 'View'), asyncHandler(adminController.getCompanyFinance));
router.get('/audit-logs', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getAuditLogs));
router.get('/audit-logs/:id', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getAuditLog));
router.get('/view-logs', requirePermission('Audit Logs', 'View'), asyncHandler(adminController.getViewLogs));

module.exports = router;
