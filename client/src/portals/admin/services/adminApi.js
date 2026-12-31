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
  AUDIT_LOGS: '/api/admin/audit-logs',
  AUDIT_LOG_BY_ID: (id) => `/api/admin/audit-logs/${id}`,
  VIEW_LOGS: ENDPOINTS.ADMIN.VIEW_LOGS,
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

export function updateAdminPaymentStatus(id, status, token) {
  return apiRequest(ADMIN_ENDPOINTS.PAYMENT_STATUS(id), {
    method: 'PATCH',
    body: { status },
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
