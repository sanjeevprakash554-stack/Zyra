import { ENV } from '../../../config/env';
import { ENDPOINTS } from '../../../config/endpoints';
import { apiRequest } from '../../../services/apiClient';

/*
 * Admin-scoped endpoint registry.
 * Reuses shared ENDPOINTS.ADMIN.* where defined; keeps new Phase 1+ Admin paths
 * scoped here until the team approves adding them to client/src/config/endpoints.js.
 */
export const ADMIN_ENDPOINTS = {
  DASHBOARD: '/api/admin/dashboard',
  EMPLOYEES: '/api/admin/employees',
  EMPLOYEE_BY_ID: (id) => `/api/admin/employees/${id}`,
  EMPLOYEE_STATUS: (id) => `/api/admin/employees/${id}/status`,
  DEPARTMENTS: '/api/admin/departments',
  DEPARTMENT_BY_ID: (id) => `/api/admin/departments/${id}`,
  DEPARTMENT_STATUS: (id) => `/api/admin/departments/${id}/status`,
  DEPARTMENTS_RENAME: '/api/admin/departments/rename',
  DESIGNATIONS: '/api/admin/designations',
  DESIGNATION_BY_ID: (id) => `/api/admin/designations/${id}`,
  DESIGNATION_STATUS: (id) => `/api/admin/designations/${id}/status`,
  DESIGNATIONS_RENAME: '/api/admin/designations/rename',
  USERS: '/api/admin/users',
  USER_BY_ID: (id) => `/api/admin/users/${id}`,
  USER_STATUS: (id) => `/api/admin/users/${id}/status`,
  USER_RESET_PASSWORD: (id) => `/api/admin/users/${id}/reset-password`,
  USER_SESSIONS: (id) => `/api/admin/users/${id}/sessions`,
  USER_REVOKE_ALL_SESSIONS: (id) => `/api/admin/users/${id}/sessions/revoke-all`,
  SESSION_BY_ID: (sid) => `/api/admin/sessions/${encodeURIComponent(sid)}`,
  ROLES: '/api/admin/roles',
  ROLE_BY_ID: (id) => `/api/admin/roles/${id}`,
  ROLE_STATUS: (id) => `/api/admin/roles/${id}/status`,
  ROLE_PERMISSIONS: (id) => `/api/admin/roles/${id}/permissions`,
  PERMISSIONS: '/api/admin/permissions',
  INVITATIONS: '/api/admin/invitations',
  INVITATION_BY_ID: (id) => `/api/admin/invitations/${id}`,
  ATTENDANCE: '/api/admin/attendance',
  ATTENDANCE_HISTORY: (userId) => `/api/admin/attendance/${userId}/history`,
  LEAVES: '/api/admin/leaves',
  LEAVE_ACTION: (id) => `/api/admin/leaves/${id}`,
  LEAVE_BALANCES: '/api/admin/leaves/balances',
  PAYROLL_SUMMARY: '/api/admin/payroll-summary',
  PAYMENTS: '/api/admin/payments',
  PAYMENT_STATUS: (id) => `/api/admin/payments/${id}/status`,
  REPORTS_OVERVIEW: '/api/admin/reports/overview',
  REPORTS_DEPARTMENTS: '/api/admin/reports/departments',
  PROJECTS: ENDPOINTS.ADMIN.PROJECTS,
  MILESTONE: ENDPOINTS.ADMIN.MILESTONE,
  COMPANY_FINANCE: ENDPOINTS.ADMIN.COMPANY_FINANCE,
  ANNOUNCEMENTS: '/api/admin/announcements',
  ANNOUNCEMENT_BY_ID: (id) => `/api/admin/announcements/${id}`,
  ANNOUNCEMENT_PUBLISH: (id) => `/api/admin/announcements/${id}/publish`,
  ANNOUNCEMENT_ARCHIVE: (id) => `/api/admin/announcements/${id}/archive`,
  ANNOUNCEMENT_PIN: (id) => `/api/admin/announcements/${id}/pin`,
  AUDIT_LOGS: '/api/admin/audit-logs',
  AUDIT_LOGS_EXPORT: '/api/admin/audit-logs/export',
  AUDIT_LOG_BY_ID: (id) => `/api/admin/audit-logs/${id}`,
  VIEW_LOGS: ENDPOINTS.ADMIN.VIEW_LOGS,
  SETTINGS: '/api/admin/settings',
  SETTINGS_RESET: '/api/admin/settings/reset',
  EXPENSES: '/api/admin/expenses',
  EXPENSE_BY_ID: (id) => `/api/admin/expenses/${id}`,
  EXPENSE_SUBMIT: (id) => `/api/admin/expenses/${id}/submit`,
  EXPENSE_APPROVE: (id) => `/api/admin/expenses/${id}/approve`,
  EXPENSE_REJECT: (id) => `/api/admin/expenses/${id}/reject`,
  EXPENSE_MARK_PAID: (id) => `/api/admin/expenses/${id}/mark-paid`,
  PAYROLL_RUNS: '/api/admin/payroll-runs',
  PAYROLL_RUN_BY_ID: (id) => `/api/admin/payroll-runs/${id}`,
  PAYROLL_RUN_STATUS: (id) => `/api/admin/payroll-runs/${id}/status`,
  FAILED_PAYMENTS: '/api/admin/payments/failed',
  PAYMENT_RETRY: (id) => `/api/admin/payments/${id}/retry`,
  PAYMENT_RESOLVE: (id) => `/api/admin/payments/${id}/resolve`,
  PROJECT_DOCUMENTS: (projectId) => `/api/admin/projects/${projectId}/documents`,
  DOCUMENT_DOWNLOAD: (docId) => `/api/admin/documents/${docId}/download`,
  DOCUMENT_DELETE: (docId) => `/api/admin/documents/${docId}`,
  LEAVE_CANCEL: (id) => `/api/admin/leaves/${id}/cancel`,
};

export function isApiMode() {
  return ENV.DATA_MODE === 'api';
}

export function fetchAdminDashboard(token) {
  return apiRequest(ADMIN_ENDPOINTS.DASHBOARD, { token });
}

export function fetchAdminEmployees(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.EMPLOYEES}${suffix}`, { token });
}

export function fetchAdminEmployeeById(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.EMPLOYEE_BY_ID(id), { token });
}

export function createAdminEmployee(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.EMPLOYEES, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminEmployee(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.EMPLOYEE_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function updateAdminEmployeeStatus(id, status, note, token) {
  return apiRequest(ADMIN_ENDPOINTS.EMPLOYEE_STATUS(id), {
    method: 'PATCH',
    body: { status, note },
    token,
  });
}

export function deleteAdminEmployee(id, token, hard = false) {
  const suffix = hard ? '?hard=true' : '';
  return apiRequest(`${ADMIN_ENDPOINTS.EMPLOYEE_BY_ID(id)}${suffix}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchAdminAttendance(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.ATTENDANCE}${suffix}`, { token });
}

export function fetchAdminAttendanceHistory(userId, params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.ATTENDANCE_HISTORY(userId)}${suffix}`, { token });
}

export function fetchAdminLeaves(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.LEAVES}${suffix}`, { token });
}

export function reviewAdminLeave(id, status, remark, token) {
  return apiRequest(ADMIN_ENDPOINTS.LEAVE_ACTION(id), {
    method: 'PATCH',
    body: { status, remark },
    token,
  });
}

export function fetchAdminLeaveBalances(token) {
  return apiRequest(ADMIN_ENDPOINTS.LEAVE_BALANCES, { token });
}

export function fetchAdminPayrollSummary(token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYROLL_SUMMARY, { token });
}

export function fetchAdminPayments(token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYMENTS, { token });
}

export function updateAdminPaymentStatus(id, status, token, failureReason = '') {
  return apiRequest(ADMIN_ENDPOINTS.PAYMENT_STATUS(id), {
    method: 'PATCH',
    body: failureReason ? { status, failureReason } : { status },
    token,
  });
}

export function fetchAdminReportsOverview(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.REPORTS_OVERVIEW}${suffix}`, { token });
}

export function fetchAdminReportsDepartments(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.REPORTS_DEPARTMENTS}${suffix}`, { token });
}

export function fetchAdminDepartments(token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENTS, { token });
}

export function createAdminDepartment(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENTS, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminDepartment(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENT_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function updateAdminDepartmentStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENT_STATUS(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function deleteAdminDepartment(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENT_BY_ID(id), {
    method: 'DELETE',
    token,
  });
}

export function renameAdminDepartment(oldName, newName, token) {
  return apiRequest(ADMIN_ENDPOINTS.DEPARTMENTS_RENAME, {
    method: 'PATCH',
    body: { oldName, newName },
    token,
  });
}

export function fetchAdminDesignations(token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATIONS, { token });
}

export function createAdminDesignation(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATIONS, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminDesignation(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATION_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function updateAdminDesignationStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATION_STATUS(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function deleteAdminDesignation(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATION_BY_ID(id), {
    method: 'DELETE',
    token,
  });
}

export function renameAdminDesignation(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.DESIGNATIONS_RENAME, {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function fetchAdminUsers(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.USERS}${suffix}`, { token });
}

export function fetchAdminUserById(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_BY_ID(id), { token });
}

export function updateAdminUser(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function updateAdminUserStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_STATUS(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function requestAdminPasswordReset(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_RESET_PASSWORD(id), {
    method: 'POST',
    token,
  });
}

export function fetchAdminUserSessions(userId, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_SESSIONS(userId), { token });
}

export function revokeAdminSession(sessionId, token) {
  return apiRequest(ADMIN_ENDPOINTS.SESSION_BY_ID(sessionId), {
    method: 'DELETE',
    token,
  });
}

export function revokeAllAdminUserSessions(userId, token) {
  return apiRequest(ADMIN_ENDPOINTS.USER_REVOKE_ALL_SESSIONS(userId), {
    method: 'POST',
    token,
  });
}

export function fetchAdminRoles(token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLES, { token });
}

export function createAdminRole(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLES, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminRole(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLE_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function updateAdminRoleStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLE_STATUS(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function updateAdminRolePermissions(id, permissions, token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLE_PERMISSIONS(id), {
    method: 'PATCH',
    body: { permissions },
    token,
  });
}

export function deleteAdminRole(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.ROLE_BY_ID(id), {
    method: 'DELETE',
    token,
  });
}

export function fetchAdminPermissions(token) {
  return apiRequest(ADMIN_ENDPOINTS.PERMISSIONS, { token });
}

export function fetchAdminInvitations(token) {
  return apiRequest(ADMIN_ENDPOINTS.INVITATIONS, { token });
}

export function createAdminInvitation(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.INVITATIONS, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function revokeAdminInvitation(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.INVITATION_BY_ID(id), {
    method: 'DELETE',
    token,
  });
}

export function fetchAdminProjects(token) {
  return apiRequest(ADMIN_ENDPOINTS.PROJECTS, { token });
}

export function updateAdminMilestone(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.MILESTONE(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function fetchCompanyFinance(token) {
  return apiRequest(ADMIN_ENDPOINTS.COMPANY_FINANCE, { token });
}

export function fetchAdminViewLogs(token) {
  return apiRequest(ADMIN_ENDPOINTS.VIEW_LOGS, { token });
}

export function fetchAdminAuditLogs(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.AUDIT_LOGS}${suffix}`, { token });
}

export function fetchAdminAuditLogById(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.AUDIT_LOG_BY_ID(id), { token });
}

export async function exportAdminAuditLogsCsv(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await fetch(`${ENV.API_HOST}${ADMIN_ENDPOINTS.AUDIT_LOGS_EXPORT}${suffix}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Audit export failed (${res.status})`);
  }
  const blob = await res.blob();
  const rowCount = Number(res.headers.get('X-Export-Row-Count') || 0);
  const truncated = res.headers.get('X-Export-Truncated') === 'true';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'zyra-system-audit-log.csv';
  a.click();
  URL.revokeObjectURL(url);
  return { rowCount, truncated };
}

export function fetchAdminAnnouncements(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.ANNOUNCEMENTS}${suffix}`, { token });
}

export function fetchAdminAnnouncementById(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_BY_ID(id), { token });
}

export function createAdminAnnouncement(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENTS, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminAnnouncement(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function publishAdminAnnouncement(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_PUBLISH(id), {
    method: 'POST',
    token,
  });
}

export function archiveAdminAnnouncement(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_ARCHIVE(id), {
    method: 'POST',
    token,
  });
}

export function togglePinAdminAnnouncement(id, pinned, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_PIN(id), {
    method: 'PATCH',
    body: pinned !== undefined ? { pinned } : {},
    token,
  });
}

export function deleteAdminAnnouncement(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENT_BY_ID(id), {
    method: 'DELETE',
    token,
  });
}

// --- Phase 7: System Settings ---
export function fetchAdminSettings(token) {
  return apiRequest(ADMIN_ENDPOINTS.SETTINGS, { token });
}

export function saveAdminSettingsApi(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.SETTINGS, {
    method: 'PUT',
    body: payload,
    token,
  });
}

export function resetAdminSettingsApi(token) {
  return apiRequest(ADMIN_ENDPOINTS.SETTINGS_RESET, {
    method: 'POST',
    token,
  });
}

// --- Phase 7: Expenses ---
export function fetchAdminExpenses(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.EXPENSES}${suffix}`, { token });
}

export function createAdminExpense(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSES, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminExpense(id, payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSE_BY_ID(id), {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function submitAdminExpense(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSE_SUBMIT(id), {
    method: 'POST',
    token,
  });
}

export function approveAdminExpense(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSE_APPROVE(id), {
    method: 'POST',
    token,
  });
}

export function rejectAdminExpense(id, rejectionReason, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSE_REJECT(id), {
    method: 'POST',
    body: { rejectionReason },
    token,
  });
}

export function markAdminExpensePaid(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.EXPENSE_MARK_PAID(id), {
    method: 'POST',
    token,
  });
}

// --- Phase 7: Payroll Runs ---
export function fetchAdminPayrollRuns(token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYROLL_RUNS, { token });
}

export function fetchAdminPayrollRunById(id, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYROLL_RUN_BY_ID(id), { token });
}

export function createAdminPayrollRun(payload, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYROLL_RUNS, {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminPayrollRunStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYROLL_RUN_STATUS(id), {
    method: 'PATCH',
    body: { status },
    token,
  });
}

// --- Phase 7: Failed Payments ---
export function fetchFailedPayments(params = {}, token) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`${ADMIN_ENDPOINTS.FAILED_PAYMENTS}${suffix}`, { token });
}

export function retryAdminPayment(id, note, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYMENT_RETRY(id), {
    method: 'POST',
    body: { note: note || '' },
    token,
  });
}

export function resolveAdminPayment(id, resolutionNote, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYMENT_RESOLVE(id), {
    method: 'POST',
    body: { resolutionNote: resolutionNote || '' },
    token,
  });
}

// --- Phase 7: Project Documents ---
export function fetchProjectDocuments(projectId, token) {
  return apiRequest(ADMIN_ENDPOINTS.PROJECT_DOCUMENTS(projectId), { token });
}

export function uploadProjectDocumentApi(projectId, file, milestoneId, token) {
  const formData = new FormData();
  formData.append('file', file);
  if (milestoneId) formData.append('milestoneId', String(milestoneId));
  return apiRequest(ADMIN_ENDPOINTS.PROJECT_DOCUMENTS(projectId), {
    method: 'POST',
    body: formData,
    token,
    isFormData: true,
  });
}

export async function downloadProjectDocumentBlob(docId, fallbackName, token) {
  const res = await fetch(`${ENV.API_HOST}${ADMIN_ENDPOINTS.DOCUMENT_DOWNLOAD(docId)}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackName || `document-${docId}`;
  a.click();
  URL.revokeObjectURL(url);
}

export function deleteProjectDocumentApi(docId, token) {
  return apiRequest(ADMIN_ENDPOINTS.DOCUMENT_DELETE(docId), {
    method: 'DELETE',
    token,
  });
}

// --- Phase 7: Leave Cancel ---
export function cancelAdminLeaveApi(id, reason, token) {
  return apiRequest(ADMIN_ENDPOINTS.LEAVE_CANCEL(id), {
    method: 'POST',
    body: { reason: reason || '' },
    token,
  });
}
