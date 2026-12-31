import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ENV } from '../../../config/env';
import { useAuth } from '../../../context/AuthContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import {
  ADMIN_USER_META,
  ANNOUNCEMENT_CATEGORY_TONES,
  buildAdminAttendanceRecords,
  buildAdminEmployees,
  buildAdminLeaveBalances,
  buildAdminLeaves,
  buildAdminPayrollRows,
  formatDepartmentCode,
  formatDesignationCode,
  formatEmployeeCode,
  formatRoleCode,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ATTENDANCE_MONTHLY_TREND,
  INITIAL_COMPANY_EXPENSES,
  INITIAL_CUSTOM_ROLES,
  INITIAL_DEMO_AUDIT_LOGS,
  INITIAL_DEPARTMENTS,
  INITIAL_DESIGNATIONS,
  INITIAL_FINANCE_MONTHLY_TREND,
  INITIAL_PAYROLL_HISTORY,
  INITIAL_SYSTEM_SETTINGS,
  INITIAL_TEAM_ACTIVITY,
  MILESTONE_STATUS_ALIASES,
  normalizeEmployeeStatus,
} from '../../../seed/admin.seed';
import { calculateGrossSalary } from '../../../utils/payroll';
import {
  archiveAdminAnnouncement,
  createAdminAnnouncement,
  createAdminDepartment,
  createAdminDesignation,
  createAdminEmployee,
  createAdminInvitation,
  createAdminRole,
  deleteAdminAnnouncement,
  deleteAdminDepartment,
  deleteAdminDesignation,
  deleteAdminEmployee,
  deleteAdminRole,
  fetchAdminAnnouncements,
  fetchAdminAttendance,
  fetchAdminAuditLogs,
  fetchAdminDashboard,
  fetchAdminDepartments,
  fetchAdminDesignations,
  fetchAdminEmployees,
  fetchAdminInvitations,
  fetchAdminLeaveBalances,
  fetchAdminLeaves,
  fetchAdminPayments,
  fetchAdminPayrollSummary,
  fetchAdminPermissions,
  fetchAdminRoles,
  fetchAdminSettings,
  fetchAdminExpenses,
  fetchAdminPayrollRuns,
  fetchFailedPayments,
  fetchAdminUserSessions,
  fetchAdminViewLogs,
  isApiMode,
  publishAdminAnnouncement,
  requestAdminPasswordReset,
  resetAdminSettingsApi,
  reviewAdminLeave,
  revokeAdminInvitation,
  revokeAdminSession,
  revokeAllAdminUserSessions,
  saveAdminSettingsApi,
  togglePinAdminAnnouncement,
  updateAdminAnnouncement,
  updateAdminDepartment,
  updateAdminDepartmentStatus,
  updateAdminDesignation,
  updateAdminDesignationStatus,
  updateAdminEmployee,
  updateAdminEmployeeStatus,
  updateAdminPaymentStatus,
  updateAdminRole,
  updateAdminRolePermissions,
  updateAdminRoleStatus,
  updateAdminUser,
  updateAdminUserStatus,
} from './adminApi';

const AdminContext = createContext(null);

/* Keeps Demo-mode Admin state synchronized across Admin route transitions
 * (e.g., Employees / Leaves / Finance / Audit <-> Admin Overview) without modifying shared App.jsx.
 * Resets automatically on full browser reload just like WorkspaceContext.
 */
let demoEmployeesCache = null;
let demoLeaveReviewMetaCache = {};
let demoLeaveAuditCache = [];
let demoFinanceAuditCache = [];
let demoAdminAuditCache = [];
let demoPayrollStatusCache = {};
let demoPaymentStatusCache = {};
let demoProjectDocsCache = {};
let demoAnnouncementsCache = null;
let demoSystemSettingsCache = null;
let demoDepartmentsCache = null;
let demoDesignationsCache = null;
let demoRolesCache = null;
let demoUserRoleOverrideCache = {};
let demoRevokedUsersCache = {};
let demoAdminInvitesCache = [];

function classifyFinanceAuditModule(action = '') {
  const clean = String(action || '').toLowerCase();
  if (clean.startsWith('payroll')) return 'Payroll';
  if (clean.startsWith('milestone') || clean.startsWith('document')) return 'Projects';
  return 'Finance';
}

function parseAuditTimestamp(value, fallbackId = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Date.parse(value);
  if (Number.isFinite(parsed)) return parsed;
  if (typeof fallbackId === 'number' && fallbackId > 1000000000000) return fallbackId;
  return 0;
}

function classifyDemoAuditSeverity(module = '', action = '', status = 'success') {
  const mod = String(module || '').trim();
  const act = String(action || '').trim();
  if (/login\s*(failed|blocked)|account\s*deactivated|sessions?\s*revoked|password\s*reset|permissions?\s*updated|role\s*deleted|user\s*role\s*changed|access\s*revoked/i.test(act)) {
    return 'Critical';
  }
  if (mod === 'Settings' && act === 'Reset') return 'Critical';
  if (act === 'Deleted' && ['Employees', 'Departments', 'Designations', 'User & Roles'].includes(mod)) {
    return 'Critical';
  }
  if (status === 'failure') return 'Warning';
  if (mod === 'Settings' && /updated|reset/i.test(act)) return 'Warning';
  if (/archived|rejected|cancelled|deactivated|revoked|failed|deleted|retried|\binactive\b/i.test(act)) {
    return 'Warning';
  }
  return 'Information';
}

function normalizeMilestoneStatus(status) {
  return MILESTONE_STATUS_ALIASES[status] || status;
}

export function AdminProvider({ children }) {
  const { user, token, organizationName } = useAuth();
  const {
    projects,
    tasks,
    leaves,
    payments,
    employees: workspaceEmployees,
    staff,
    invitations,
    viewLogs,
    updateLeaveStatus,
    updateProjectMilestone,
    recordAttendanceView,
  } = useWorkspace();
  const { showToast } = useToast();

  const [apiDashboard, setApiDashboard] = useState(null);
  const [apiAttendance, setApiAttendance] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [apiLeaves, setApiLeaves] = useState(null);
  const [apiLeaveBalances, setApiLeaveBalances] = useState(null);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [leaveReviewMeta, setLeaveReviewMeta] = useState(() =>
    isApiMode() ? {} : demoLeaveReviewMetaCache
  );
  const [leaveAuditTrail, setLeaveAuditTrail] = useState(() =>
    isApiMode() ? [] : demoLeaveAuditCache
  );
  const [apiPayrollRows, setApiPayrollRows] = useState(null);
  const [apiPayments, setApiPayments] = useState(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [payrollStatusOverrides, setPayrollStatusOverrides] = useState(() =>
    isApiMode() ? {} : demoPayrollStatusCache
  );
  const [paymentStatusOverrides, setPaymentStatusOverrides] = useState(() =>
    isApiMode() ? {} : demoPaymentStatusCache
  );
  const [financeAuditTrail, setFinanceAuditTrail] = useState(() =>
    isApiMode() ? [] : demoFinanceAuditCache
  );
  const [adminAuditTrail, setAdminAuditTrail] = useState(() => demoAdminAuditCache);
  const [apiViewLogs, setApiViewLogs] = useState(null);
  const [viewLogsLoading, setViewLogsLoading] = useState(false);
  const [apiAuditLogs, setApiAuditLogs] = useState(null);
  const [apiAuditPagination, setApiAuditPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 1,
  });
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);
  const [auditLogsError, setAuditLogsError] = useState('');
  const [auditAvailableActions, setAuditAvailableActions] = useState([]);
  const [auditLogPermissions, setAuditLogPermissions] = useState(() =>
    isApiMode() ? { view: false, export: false } : { view: true, export: true }
  );
  const [projectDocs, setProjectDocs] = useState(() =>
    isApiMode() ? {} : demoProjectDocsCache
  );
  const [announcements, setAnnouncements] = useState(() => {
    if (isApiMode()) {
      return [];
    }
    if (Array.isArray(demoAnnouncementsCache)) {
      return demoAnnouncementsCache;
    }
    demoAnnouncementsCache = INITIAL_ANNOUNCEMENTS;
    return INITIAL_ANNOUNCEMENTS;
  });
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementsError, setAnnouncementsError] = useState('');
  const [announcementCounts, setAnnouncementCounts] = useState(null);
  const [announcementPermissions, setAnnouncementPermissions] = useState(() =>
    isApiMode()
      ? { view: true, create: false, edit: false, delete: false }
      : { view: true, create: true, edit: true, delete: true }
  );
  const [announcementPagination, setAnnouncementPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 1,
  });
  const [systemSettings, setSystemSettings] = useState(() => {
    const defaults = {
      ...INITIAL_SYSTEM_SETTINGS,
      organizationName: organizationName || INITIAL_SYSTEM_SETTINGS.organizationName,
      mandatoryAttendanceAudit: true,
    };
    if (isApiMode()) {
      return defaults;
    }
    if (demoSystemSettingsCache) {
      return demoSystemSettingsCache;
    }
    demoSystemSettingsCache = defaults;
    return defaults;
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsPermissions, setSettingsPermissions] = useState(() =>
    isApiMode() ? { view: true, edit: false } : { view: true, edit: true }
  );
  const [apiExpenses, setApiExpenses] = useState(null);
  const [apiPayrollRuns, setApiPayrollRuns] = useState(null);
  const [apiFailedPayments, setApiFailedPayments] = useState(null);
  const [rawDepartments, setRawDepartments] = useState(() => {
    if (isApiMode()) {
      return [];
    }
    if (Array.isArray(demoDepartmentsCache)) {
      return demoDepartmentsCache;
    }
    demoDepartmentsCache = INITIAL_DEPARTMENTS;
    return INITIAL_DEPARTMENTS;
  });
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [rawDesignations, setRawDesignations] = useState(() => {
    if (isApiMode()) {
      return [];
    }
    if (Array.isArray(demoDesignationsCache)) {
      return demoDesignationsCache;
    }
    demoDesignationsCache = INITIAL_DESIGNATIONS;
    return INITIAL_DESIGNATIONS;
  });
  const [designationsLoading, setDesignationsLoading] = useState(false);
  const [rawRoles, setRawRoles] = useState(() => {
    if (isApiMode()) {
      return [];
    }
    if (Array.isArray(demoRolesCache)) {
      return demoRolesCache;
    }
    demoRolesCache = INITIAL_CUSTOM_ROLES;
    return INITIAL_CUSTOM_ROLES;
  });
  const [apiPermissions, setApiPermissions] = useState(null);
  const [userRoleOverrides, setUserRoleOverrides] = useState(() =>
    isApiMode() ? {} : demoUserRoleOverrideCache
  );
  const [revokedUserMap, setRevokedUserMap] = useState(() => demoRevokedUsersCache);
  const [demoAdminInvites, setDemoAdminInvites] = useState(() => demoAdminInvitesCache);
  const [apiInvitations, setApiInvitations] = useState(null);
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminEmployees, setAdminEmployees] = useState(() => {
    if (!isApiMode() && Array.isArray(demoEmployeesCache)) {
      return demoEmployeesCache;
    }
    const initial = buildAdminEmployees(workspaceEmployees, staff);
    if (!isApiMode()) {
      demoEmployeesCache = initial;
    }
    return initial;
  });

  // Sync Demo caches whenever Admin state changes
  useEffect(() => {
    if (!isApiMode()) {
      demoEmployeesCache = adminEmployees;
    }
  }, [adminEmployees]);

  useEffect(() => {
    if (!isApiMode()) {
      demoLeaveReviewMetaCache = leaveReviewMeta;
    }
  }, [leaveReviewMeta]);

  useEffect(() => {
    if (!isApiMode()) {
      demoLeaveAuditCache = leaveAuditTrail;
    }
  }, [leaveAuditTrail]);

  useEffect(() => {
    if (!isApiMode()) {
      demoPayrollStatusCache = payrollStatusOverrides;
    }
  }, [payrollStatusOverrides]);

  useEffect(() => {
    if (!isApiMode()) {
      demoPaymentStatusCache = paymentStatusOverrides;
    }
  }, [paymentStatusOverrides]);

  useEffect(() => {
    if (!isApiMode()) {
      demoFinanceAuditCache = financeAuditTrail;
    }
  }, [financeAuditTrail]);

  useEffect(() => {
    if (!isApiMode()) {
      demoProjectDocsCache = projectDocs;
    }
  }, [projectDocs]);

  useEffect(() => {
    if (!isApiMode()) {
      demoAnnouncementsCache = announcements;
    }
  }, [announcements]);

  useEffect(() => {
    demoAdminAuditCache = adminAuditTrail;
  }, [adminAuditTrail]);

  useEffect(() => {
    if (!isApiMode()) {
      demoSystemSettingsCache = systemSettings;
    }
  }, [systemSettings]);

  useEffect(() => {
    if (!isApiMode()) {
      demoDepartmentsCache = rawDepartments;
    }
  }, [rawDepartments]);

  useEffect(() => {
    if (!isApiMode()) {
      demoDesignationsCache = rawDesignations;
    }
  }, [rawDesignations]);

  useEffect(() => {
    if (!isApiMode()) {
      demoRolesCache = rawRoles;
    }
  }, [rawRoles]);

  useEffect(() => {
    if (!isApiMode()) {
      demoUserRoleOverrideCache = userRoleOverrides;
    }
  }, [userRoleOverrides]);

  useEffect(() => {
    demoRevokedUsersCache = revokedUserMap;
  }, [revokedUserMap]);

  useEffect(() => {
    demoAdminInvitesCache = demoAdminInvites;
  }, [demoAdminInvites]);

  const logAdminAudit = useCallback(
    ({
      module = 'General',
      action = 'Updated',
      target = '—',
      description = '',
      recordId = '',
      status = 'success',
      severity = null,
      persistence = 'Session only',
    }) => {
      const actor = user?.fullName || user?.firstName || 'Admin';
      const actorRole = user?.role || 'admin';
      const now = Date.now();
      const resolvedStatus = status === 'failure' ? 'failure' : 'success';
      const entry = {
        id: now + Math.random(),
        sortTs: now,
        timestamp: new Date(now).toLocaleString('en-IN'),
        actor,
        actorEmail: user?.email || null,
        actorRole,
        role: actorRole,
        module,
        action,
        target,
        description,
        recordId: recordId ? String(recordId) : '',
        status: resolvedStatus,
        severity: severity || classifyDemoAuditSeverity(module, action, resolvedStatus),
        persistence,
      };
      setAdminAuditTrail((prev) => [entry, ...prev]);
      return entry;
    },
    [user]
  );

  const refreshViewLogs = useCallback(async () => {
    if (!isApiMode() || !token) {
      setApiViewLogs(null);
      setLastRefreshed(new Date());
      return true;
    }
    setViewLogsLoading(true);
    try {
      const res = await fetchAdminViewLogs(token);
      if (Array.isArray(res?.logs)) {
        setApiViewLogs(
          res.logs.map((log) => ({
            id: log.id,
            viewer: log.viewer?.fullName || log.viewerRole || 'Admin',
            viewerRole: log.viewerRole || 'admin',
            target: log.targetUser?.fullName || 'Employee',
            resource: log.resource || 'Attendance History',
            timestamp: log.viewedAt
              ? new Date(log.viewedAt).toLocaleString('en-IN')
              : '—',
            sortTs: log.viewedAt ? new Date(log.viewedAt).getTime() : 0,
            source: 'api',
            persistence: 'API / Database',
          }))
        );
      }
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load attendance view logs from server');
      return false;
    } finally {
      setViewLogsLoading(false);
    }
  }, [token, showToast]);
  const refreshAuditLogs = useCallback(
    async (params = {}) => {
      if (!isApiMode() || !token) {
        setApiAuditLogs(null);
        setAuditLogsError('');
        return true;
      }
      setAuditLogsLoading(true);
      setAuditLogsError('');
      try {
        const res = await fetchAdminAuditLogs(params, token);
        setApiAuditLogs(Array.isArray(res?.logs) ? res.logs : []);
        if (Array.isArray(res?.availableActions)) {
          setAuditAvailableActions(res.availableActions);
        }
        if (res?.permissions) {
          setAuditLogPermissions(res.permissions);
        }
        if (res?.pagination) {
          setApiAuditPagination(res.pagination);
        }
        setLastRefreshed(new Date());
        return true;
      } catch (err) {
        setApiAuditLogs([]);
        const msg = err.message || 'Unable to load audit logs from server';
        setAuditLogsError(msg);
        if (/forbidden|permission|unauthorized|denied/i.test(msg)) {
          setAuditLogPermissions({ view: false, export: false });
        }
        showToast(msg);
        return false;
      } finally {
        setAuditLogsLoading(false);
      }
    },
    [token, showToast]
  );

  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(() => new Date());

  // Keep demo employees synced if HR invites a new member into WorkspaceContext
  useEffect(() => {
    if (isApiMode()) return;
    setAdminEmployees((prev) => {
      const existingNames = new Set(prev.map((e) => e.fullName.toLowerCase()));
      const existingEmails = new Set(prev.map((e) => e.email.toLowerCase()));
      const mergedFromWorkspace = buildAdminEmployees(workspaceEmployees, staff);
      const newcomers = mergedFromWorkspace.filter(
        (emp) =>
          !existingNames.has(emp.fullName.toLowerCase()) &&
          !existingEmails.has(emp.email.toLowerCase())
      );
      if (!newcomers.length) return prev;
      let nextId = prev.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0);
      const appended = newcomers.map((emp) => {
        nextId += 1;
        return {
          ...emp,
          id: nextId,
          employeeCode: formatEmployeeCode(nextId),
        };
      });
      return [...prev, ...appended];
    });
  }, [workspaceEmployees, staff]);

  const refreshEmployees = useCallback(async () => {
    if (!isApiMode() || !token) {
      setLastRefreshed(new Date());
      return;
    }
    setEmployeesLoading(true);
    try {
      const data = await fetchAdminEmployees({}, token);
      if (Array.isArray(data?.employees)) {
        setAdminEmployees(
          data.employees.map((emp) => ({
            ...emp,
            status: normalizeEmployeeStatus(emp.status || emp.employmentStatus),
          }))
        );
      }
      setLastRefreshed(new Date());
    } catch (err) {
      showToast(err.message || 'Unable to load employees from server');
    } finally {
      setEmployeesLoading(false);
    }
  }, [token, showToast]);

  // Initial API load when running in API mode
  useEffect(() => {
    if (isApiMode() && token) {
      refreshEmployees();
    }
  }, [token, refreshEmployees]);

  const refreshAttendance = useCallback(
    async (params = {}) => {
      if (!isApiMode() || !token) {
        setApiAttendance(null);
        setLastRefreshed(new Date());
        return true;
      }
      setAttendanceLoading(true);
      try {
        const data = await fetchAdminAttendance(params, token);
        setApiAttendance(data);
        setLastRefreshed(new Date());
        return true;
      } catch (err) {
        showToast(err.message || 'Unable to load attendance records from server');
        return false;
      } finally {
        setAttendanceLoading(false);
      }
    },
    [token, showToast]
  );

  const refreshDashboard = useCallback(async () => {
    setLoading(true);
    try {
      if (isApiMode() && token) {
        const [dashData] = await Promise.all([
          fetchAdminDashboard(token),
          refreshEmployees(),
        ]);
        setApiDashboard(dashData);
        showToast('Dashboard synced with server');
      } else {
        setApiDashboard(null);
        showToast('Dashboard refreshed (demo data)');
      }
      setLastRefreshed(new Date());
    } catch (err) {
      showToast(err.message || 'Unable to reach Admin API; showing local data');
    } finally {
      setLoading(false);
    }
  }, [token, showToast, refreshEmployees]);

  const addEmployee = useCallback(
    async (payload) => {
      const cleanCode = String(payload.employeeCode || '').trim().toUpperCase();
      const cleanEmail = String(payload.email || '').trim().toLowerCase();

      if (adminEmployees.some((e) => String(e.employeeCode || '').toUpperCase() === cleanCode)) {
        const msg = `Employee ID "${cleanCode}" already exists.`;
        showToast(msg);
        throw new Error(msg);
      }
      if (adminEmployees.some((e) => String(e.email || '').toLowerCase() === cleanEmail)) {
        const msg = `An employee with email "${cleanEmail}" already exists.`;
        showToast(msg);
        throw new Error(msg);
      }

      if (isApiMode() && token) {
        const res = await createAdminEmployee(
          { ...payload, employeeCode: cleanCode, email: cleanEmail },
          token
        );
        const created = {
          ...res.employee,
          status: normalizeEmployeeStatus(res.employee?.status || res.employee?.employmentStatus),
        };
        setAdminEmployees((prev) => [created, ...prev]);
        showToast(`Employee "${created.fullName}" added`);
        return created;
      }

      const maxId = adminEmployees.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0);
      const created = {
        ...payload,
        id: maxId + 1,
        employeeCode: cleanCode || formatEmployeeCode(maxId + 1),
        email: cleanEmail,
        status: normalizeEmployeeStatus(payload.status),
        monthlySalary: Number(payload.monthlySalary) || 0,
        leavingDate: payload.status === 'Inactive' ? new Date().toISOString().slice(0, 10) : '',
      };
      setAdminEmployees((prev) => [created, ...prev]);
      logAdminAudit({
        module: 'Employees',
        action: 'Created',
        target: created.fullName,
        description: `Added ${created.designation} in ${created.department}`,
        recordId: created.employeeCode,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      showToast(`Employee "${created.fullName}" added`);
      return created;
    },
    [adminEmployees, token, showToast, logAdminAudit]
  );

  const editEmployee = useCallback(
    async (employeeId, payload) => {
      const target = adminEmployees.find((e) => e.id === employeeId);
      if (!target) return null;

      const cleanCode = String(payload.employeeCode || '').trim().toUpperCase();
      const cleanEmail = String(payload.email || '').trim().toLowerCase();
      const nextRole = payload.role || target.role;
      const nextStatus = normalizeEmployeeStatus(payload.status || target.status);
      const isSelf =
        Boolean(user?.email) && target.email?.toLowerCase() === user.email.toLowerCase();
      const activeAdmins = adminEmployees.filter(
        (e) => e.role === 'admin' && e.status !== 'Inactive'
      );
      const isLastActiveAdmin =
        target.role === 'admin' && target.status !== 'Inactive' && activeAdmins.length <= 1;

      if (isSelf && nextStatus === 'Inactive') {
        const msg = 'You cannot deactivate your own active Admin account.';
        showToast(msg);
        throw new Error(msg);
      }
      if (isSelf && nextRole !== 'admin') {
        const msg = 'You cannot remove Admin access from your own account.';
        showToast(msg);
        throw new Error(msg);
      }
      if (isLastActiveAdmin && (nextStatus === 'Inactive' || nextRole !== 'admin')) {
        const msg = 'Cannot deactivate or demote the last active Admin.';
        showToast(msg);
        throw new Error(msg);
      }

      if (
        adminEmployees.some(
          (e) => e.id !== employeeId && String(e.employeeCode || '').toUpperCase() === cleanCode
        )
      ) {
        const msg = `Employee ID "${cleanCode}" is already assigned to another employee.`;
        showToast(msg);
        throw new Error(msg);
      }
      if (
        adminEmployees.some(
          (e) => e.id !== employeeId && String(e.email || '').toLowerCase() === cleanEmail
        )
      ) {
        const msg = `Email "${cleanEmail}" is already used by another employee.`;
        showToast(msg);
        throw new Error(msg);
      }

      if (isApiMode() && token) {
        const res = await updateAdminEmployee(
          employeeId,
          { ...payload, employeeCode: cleanCode, email: cleanEmail, status: nextStatus, role: nextRole },
          token
        );
        const updated = {
          ...res.employee,
          status: normalizeEmployeeStatus(res.employee?.status || res.employee?.employmentStatus),
        };
        setAdminEmployees((prev) => prev.map((e) => (e.id === employeeId ? updated : e)));
        showToast(`Updated "${updated.fullName}"`);
        return updated;
      }

      let updatedRecord = null;
      setAdminEmployees((prev) =>
        prev.map((e) => {
          if (e.id !== employeeId) return e;
          updatedRecord = {
            ...e,
            ...payload,
            employeeCode: cleanCode,
            email: cleanEmail,
            role: nextRole,
            status: nextStatus,
            monthlySalary: Number(payload.monthlySalary) || 0,
            leavingDate:
              nextStatus === 'Inactive'
                ? e.leavingDate || new Date().toISOString().slice(0, 10)
                : '',
          };
          return updatedRecord;
        })
      );
      logAdminAudit({
        module: 'Employees',
        action: 'Updated',
        target: payload.fullName || target.fullName,
        description: `Updated employee details (${cleanCode})`,
        recordId: cleanCode,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      showToast(`Updated "${payload.fullName}"`);
      return updatedRecord;
    },
    [adminEmployees, user, token, showToast, logAdminAudit]
  );

  const changeEmployeeStatus = useCallback(
    async (employeeId, nextStatus, note = '') => {
      const normalized = normalizeEmployeeStatus(nextStatus);
      const target = adminEmployees.find((e) => e.id === employeeId);
      if (!target) return null;

      if (normalized === 'Inactive') {
        if (user?.email && target.email?.toLowerCase() === user.email.toLowerCase()) {
          const msg = 'You cannot deactivate your own active Admin account.';
          showToast(msg);
          throw new Error(msg);
        }
        const activeAdmins = adminEmployees.filter(
          (e) => e.role === 'admin' && e.status !== 'Inactive'
        );
        if (target.role === 'admin' && target.status !== 'Inactive' && activeAdmins.length <= 1) {
          const msg = 'Cannot deactivate the last active Admin.';
          showToast(msg);
          throw new Error(msg);
        }
      }

      if (isApiMode() && token) {
        const res = await updateAdminEmployeeStatus(employeeId, normalized, note, token);
        const updated = {
          ...res.employee,
          status: normalizeEmployeeStatus(res.employee?.status || res.employee?.employmentStatus),
        };
        setAdminEmployees((prev) => prev.map((e) => (e.id === employeeId ? updated : e)));
        showToast(res.employee?.persistenceNote || `${target.fullName} marked as ${normalized}`);
        return updated;
      }

      const leavingDate =
        normalized === 'Inactive' ? new Date().toISOString().slice(0, 10) : '';
      let updatedRecord = null;
      setAdminEmployees((prev) =>
        prev.map((e) => {
          if (e.id !== employeeId) return e;
          updatedRecord = { ...e, status: normalized, leavingDate };
          return updatedRecord;
        })
      );
      logAdminAudit({
        module: 'Employees',
        action: `Status: ${normalized}`,
        target: target.fullName,
        description: note || `Employment status changed to ${normalized}`,
        recordId: target.employeeCode,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      showToast(`${target.fullName} marked as ${normalized}`);
      return updatedRecord;
    },
    [adminEmployees, user, token, showToast, logAdminAudit]
  );

  const removeEmployee = useCallback(
    async (employeeId, { hard = false } = {}) => {
      const target = adminEmployees.find((e) => e.id === employeeId);
      if (!target) return false;

      if (user?.email && target.email?.toLowerCase() === user.email.toLowerCase()) {
        showToast('You cannot remove your own active Admin account');
        return false;
      }

      const activeAdmins = adminEmployees.filter(
        (e) => e.role === 'admin' && e.status !== 'Inactive'
      );
      if (target.role === 'admin' && target.status !== 'Inactive' && activeAdmins.length <= 1) {
        showToast('Cannot deactivate or delete the last active Admin');
        return false;
      }

      if (isApiMode() && token) {
        await deleteAdminEmployee(employeeId, token, hard);
      }

      if (hard) {
        setAdminEmployees((prev) => prev.filter((e) => e.id !== employeeId));
        showToast(`Employee "${target.fullName}" deleted`);
      } else {
        setAdminEmployees((prev) =>
          prev.map((e) =>
            e.id === employeeId
              ? { ...e, status: 'Inactive', leavingDate: new Date().toISOString().slice(0, 10) }
              : e
          )
        );
        logAdminAudit({
          module: 'Employees',
          action: 'Deactivated',
          target: target.fullName,
          description: 'Account marked Inactive; historical records preserved',
          recordId: target.employeeCode,
          persistence: isApiMode() ? 'API / Database' : 'Session only',
        });
        showToast(`Employee "${target.fullName}" deactivated`);
      }
      return true;
    },
    [adminEmployees, user, token, showToast, logAdminAudit]
  );

  const metrics = useMemo(() => {
    if (apiDashboard?.summary) {
      return apiDashboard.summary;
    }

    const totalEmployees = adminEmployees.length;
    const presentToday = adminEmployees.filter((e) => e.status === 'Active').length;
    const onLeaveToday = adminEmployees.filter((e) => e.status === 'On Leave').length;
    const inactiveCount = adminEmployees.filter((e) => e.status === 'Inactive').length;
    const invitedCount = invitations.filter((i) => i.status === 'Pending').length;

    const allMilestones = projects.flatMap((p) =>
      p.m.map((m) => ({ ...m, status: normalizeMilestoneStatus(m.status) }))
    );
    const sumMilestones = (fn) => allMilestones.filter(fn).reduce((acc, m) => acc + (m.amount || 0), 0);

    const contractValue = sumMilestones(() => true);
    const receivedAmount = sumMilestones((m) => m.status === 'Paid');
    const overdueAmount = sumMilestones((m) => m.status === 'Overdue');
    const pendingAmount = contractValue - receivedAmount;
    const collectionPct = contractValue ? Math.round((receivedAmount / contractValue) * 100) : 0;

    const pendingLeaves = leaves.filter((l) => l.status === 'Pending');
    const pendingPayments = payments.filter((p) => p.status === 'Pending');
    const paidPayments = payments.filter((p) => p.status === 'Paid');

    const payrollEstimate = staff.reduce((acc, member) => acc + calculateGrossSalary(member), 0);
    const totalPayments = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
    const paidPaymentsTotal = paidPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
    const pendingPaymentsTotal = pendingPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;
    const taskCompletionPct = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

    const deptCounts = adminEmployees.reduce((acc, emp) => {
      const dept = emp.department || 'Unassigned';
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
      totalEmployees,
      presentToday,
      onLeaveToday,
      inactiveCount,
      invitedCount,
      pendingInvites: invitedCount,
      contractValue,
      receivedAmount,
      pendingAmount,
      overdueAmount,
      collectionPct,
      pendingLeavesCount: pendingLeaves.length,
      pendingPaymentsCount: pendingPayments.length,
      pendingApprovalsTotal: pendingLeaves.length + pendingPayments.length,
      payrollEstimate,
      totalPayments,
      paidPaymentsTotal,
      pendingPaymentsTotal,
      tasksTotal: tasks.length,
      inProgressTasks,
      completedTasks,
      taskCompletionPct,
      viewLogsCount: viewLogs.length,
      departmentBreakdown,
    };
  }, [apiDashboard, adminEmployees, projects, leaves, payments, staff, tasks, invitations, viewLogs]);

  const refreshLeaves = useCallback(async () => {
    if (!isApiMode() || !token) {
      setApiLeaves(null);
      setApiLeaveBalances(null);
      setLastRefreshed(new Date());
      return true;
    }
    setLeavesLoading(true);
    try {
      const [leavesRes, balancesRes] = await Promise.all([
        fetchAdminLeaves({}, token),
        fetchAdminLeaveBalances(token),
      ]);
      setApiLeaves(Array.isArray(leavesRes?.leaves) ? leavesRes.leaves : []);
      setApiLeaveBalances(Array.isArray(balancesRes?.balances) ? balancesRes.balances : []);
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load leave records from server');
      return false;
    } finally {
      setLeavesLoading(false);
    }
  }, [token, showToast]);

  const reviewLeaveRequest = useCallback(
    async (leaveId, nextStatus, remark = '') => {
      if (!['Approved', 'Rejected'].includes(nextStatus)) {
        throw new Error('Status must be Approved or Rejected');
      }
      const cleanRemark = String(remark || '').trim();
      const reviewerName = user?.fullName || user?.firstName || 'Admin';
      const nowLabel = new Date().toLocaleString('en-IN');

      if (isApiMode() && token) {
        const res = await reviewAdminLeave(leaveId, nextStatus, cleanRemark, token);
        const updated = res?.leave;
        setApiLeaves((prev) =>
          Array.isArray(prev)
            ? prev.map((l) => (l.id === leaveId ? { ...l, ...updated } : l))
            : prev
        );
        setLeaveAuditTrail((prev) => [
          {
            id: Date.now(),
            actor: reviewerName,
            role: 'Admin',
            action: nextStatus,
            target: updated?.employeeName || updated?.name || `Leave #${leaveId}`,
            remark: cleanRemark,
            timestamp: nowLabel,
          },
          ...prev,
        ]);
        showToast(`Leave ${nextStatus.toLowerCase()}`);
        await refreshLeaves();
        return updated;
      }

      const target = leaves.find((l) => l.id === leaveId);
      if (!target) {
        throw new Error('Leave request not found');
      }
      if (target.status !== 'Pending') {
        const msg = `This leave request is already ${target.status.toLowerCase()}.`;
        showToast(msg);
        throw new Error(msg);
      }

      // Update shared WorkspaceContext so HR, Employee, and Admin portals stay in sync
      updateLeaveStatus(leaveId, nextStatus);

      setLeaveReviewMeta((prev) => ({
        ...prev,
        [leaveId]: {
          ...(prev[leaveId] || {}),
          reviewedBy: reviewerName,
          reviewedAt: nowLabel,
          remark: cleanRemark,
        },
      }));

      setLeaveAuditTrail((prev) => [
        {
          id: Date.now(),
          actor: reviewerName,
          role: 'Admin',
          action: nextStatus,
          target: target.name,
          remark: cleanRemark,
          timestamp: nowLabel,
        },
        ...prev,
      ]);

      return { ...target, status: nextStatus, reviewedBy: reviewerName, remark: cleanRemark };
    },
    [user, token, leaves, updateLeaveStatus, showToast, refreshLeaves]
  );

  const logFinanceAudit = useCallback(
    (action, target, detail = '') => {
      const actor = user?.fullName || user?.firstName || 'Admin';
      const entry = {
        id: Date.now() + Math.random(),
        actor,
        role: 'Admin',
        action,
        target,
        detail,
        timestamp: new Date().toLocaleString('en-IN'),
      };
      setFinanceAuditTrail((prev) => [entry, ...prev]);
    },
    [user]
  );

  const refreshPayrollFinance = useCallback(async () => {
    if (!isApiMode() || !token) {
      setApiPayrollRows(null);
      setApiPayments(null);
      setApiExpenses(null);
      setApiPayrollRuns(null);
      setApiFailedPayments(null);
      setLastRefreshed(new Date());
      return true;
    }
    setFinanceLoading(true);
    try {
      const [payrollRes, paymentsRes, expensesRes, runsRes, failedRes] = await Promise.all([
        fetchAdminPayrollSummary(token),
        fetchAdminPayments(token),
        fetchAdminExpenses({}, token).catch(() => null),
        fetchAdminPayrollRuns(token).catch(() => null),
        fetchFailedPayments({ includeResolved: 'true' }, token).catch(() => null),
      ]);
      setApiPayrollRows(Array.isArray(payrollRes?.rows) ? payrollRes.rows : []);
      setApiPayments(Array.isArray(paymentsRes?.payments) ? paymentsRes.payments : []);
      if (expensesRes && Array.isArray(expensesRes.expenses)) setApiExpenses(expensesRes.expenses);
      if (runsRes && Array.isArray(runsRes.runs)) setApiPayrollRuns(runsRes.runs);
      if (failedRes && Array.isArray(failedRes.payments)) setApiFailedPayments(failedRes.payments);
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load payroll & finance data from server');
      return false;
    } finally {
      setFinanceLoading(false);
    }
  }, [token, showToast]);

  const attendanceRecords = useMemo(() => {
    if (apiAttendance?.records) {
      return apiAttendance.records;
    }
    return buildAdminAttendanceRecords(adminEmployees, staff, ENV.WORKING_DAYS_PER_MONTH);
  }, [apiAttendance, adminEmployees, staff]);

  const adminLeaves = useMemo(() => {
    if (Array.isArray(apiLeaves)) {
      return apiLeaves;
    }
    return buildAdminLeaves(leaves, adminEmployees, leaveReviewMeta);
  }, [apiLeaves, leaves, adminEmployees, leaveReviewMeta]);

  const leaveBalances = useMemo(() => {
    if (Array.isArray(apiLeaveBalances)) {
      return apiLeaveBalances;
    }
    return buildAdminLeaveBalances(adminEmployees, adminLeaves);
  }, [apiLeaveBalances, adminEmployees, adminLeaves]);

  const adminPayments = useMemo(() => {
    const base = Array.isArray(apiPayments) ? apiPayments : payments;
    return base.map((p) => ({
      ...p,
      status: paymentStatusOverrides[p.id] || p.status,
    }));
  }, [apiPayments, payments, paymentStatusOverrides]);

  const payrollRows = useMemo(() => {
    if (Array.isArray(apiPayrollRows)) {
      return apiPayrollRows.map((row) => ({
        ...row,
        status: payrollStatusOverrides[row.id]?.status || row.status,
        note: payrollStatusOverrides[row.id]?.note || row.note || '',
        updatedAt: payrollStatusOverrides[row.id]?.updatedAt || row.updatedAt || '',
      }));
    }
    return buildAdminPayrollRows(
      adminEmployees,
      attendanceRecords,
      adminPayments,
      ENV.WORKING_DAYS_PER_MONTH,
      payrollStatusOverrides
    );
  }, [apiPayrollRows, adminEmployees, attendanceRecords, adminPayments, payrollStatusOverrides]);

  const updatePayrollRecordStatus = useCallback(
    async (employeeId, nextStatus, note = '') => {
      if (!['Paid', 'Pending', 'Failed'].includes(nextStatus)) {
        throw new Error('Invalid payroll status');
      }
      const target = payrollRows.find((r) => r.id === employeeId);
      if (!target) {
        throw new Error('Payroll record not found');
      }

      const nowLabel = new Date().toLocaleString('en-IN');
      const cleanNote = String(note || '').trim();

      if (isApiMode() && token && target.paymentId) {
        await updateAdminPaymentStatus(
          target.paymentId,
          nextStatus,
          token,
          nextStatus === 'Failed' ? cleanNote || 'Marked failed by Admin' : cleanNote
        );
      }

      setPayrollStatusOverrides((prev) => ({
        ...prev,
        [employeeId]: { status: nextStatus, note: cleanNote, updatedAt: nowLabel },
      }));

      if (target.paymentId) {
        setPaymentStatusOverrides((prev) => ({
          ...prev,
          [target.paymentId]: nextStatus,
        }));
      }

      logFinanceAudit(
        `Payroll ${nextStatus}`,
        `${target.fullName} (${target.employeeCode})`,
        cleanNote || `Net salary status updated to ${nextStatus}`
      );
      showToast(`${target.fullName}'s payroll marked as ${nextStatus}`);
      if (isApiMode() && token) {
        await refreshPayrollFinance();
      }
      return true;
    },
    [payrollRows, token, logFinanceAudit, showToast, refreshPayrollFinance]
  );

  const updateAdminPaymentRecordStatus = useCallback(
    async (paymentId, nextStatus, failureReason = '') => {
      if (!['Paid', 'Pending', 'Failed'].includes(nextStatus)) {
        throw new Error('Invalid payment status');
      }
      const list = Array.isArray(apiPayments) ? apiPayments : payments;
      const target = list.find((p) => p.id === paymentId);
      if (!target) return false;

      if (isApiMode() && token) {
        const res = await updateAdminPaymentStatus(paymentId, nextStatus, token, failureReason);
        const updatedPayment = res?.payment;
        setApiPayments((prev) =>
          Array.isArray(prev)
            ? prev.map((p) => (p.id === paymentId ? { ...p, ...(updatedPayment || { status: nextStatus }) } : p))
            : prev
        );
      }

      setPaymentStatusOverrides((prev) => ({
        ...prev,
        [paymentId]: nextStatus,
      }));

      // Keep matching Salary row in Payroll breakdown synchronized in both directions
      if (target.type === 'Salary') {
        const matchedEmp = adminEmployees.find(
          (e) => e.fullName.toLowerCase() === String(target.name || '').toLowerCase()
        );
        if (matchedEmp) {
          setPayrollStatusOverrides((prev) => ({
            ...prev,
            [matchedEmp.id]: {
              status: nextStatus,
              note: failureReason || `Synced from payment #${paymentId}`,
              updatedAt: new Date().toLocaleString('en-IN'),
            },
          }));
        }
      }

      logFinanceAudit(
        `Payment ${nextStatus}`,
        `${target.name} · ${target.type}`,
        failureReason
          ? `${failureReason} (₹${Number(target.amount || 0).toLocaleString('en-IN')})`
          : `Amount ₹${Number(target.amount || 0).toLocaleString('en-IN')}`
      );
      showToast(`${target.name}'s ${target.type.toLowerCase()} marked as ${nextStatus}`);
      if (isApiMode() && token) {
        await refreshPayrollFinance();
      }
      return true;
    },
    [apiPayments, payments, adminEmployees, token, logFinanceAudit, showToast, refreshPayrollFinance]
  );

  const attachProjectDocument = useCallback(
    (projectId, fileMeta) => {
      const project = projects.find((p) => p.id === projectId);
      setProjectDocs((prev) => ({
        ...prev,
        [projectId]: fileMeta,
      }));
      logFinanceAudit(
        'Document attached',
        project ? project.n : `Project #${projectId}`,
        `${fileMeta.name} (${fileMeta.sizeLabel})`
      );
      showToast(`Attached "${fileMeta.name}" (session metadata)`);
    },
    [projects, logFinanceAudit, showToast]
  );

  const trackedMilestoneUpdate = useCallback(
    (projectId, milestoneId, newStatus) => {
      const project = projects.find((p) => p.id === projectId);
      const milestone = project?.m?.find((m) => m.id === milestoneId);
      updateProjectMilestone(projectId, milestoneId, newStatus);
      logFinanceAudit(
        'Milestone updated',
        project ? `${project.n} · ${milestone?.title || ''}` : `Milestone #${milestoneId}`,
        `Status set to ${newStatus}`
      );
    },
    [projects, updateProjectMilestone, logFinanceAudit]
  );

  const refreshAnnouncements = useCallback(
    async (params = {}) => {
      if (!isApiMode() || !token) {
        setLastRefreshed(new Date());
        return true;
      }
      setAnnouncementsLoading(true);
      setAnnouncementsError('');
      try {
        const res = await fetchAdminAnnouncements(params, token);
        setAnnouncements(Array.isArray(res?.announcements) ? res.announcements : []);
        if (res?.counts) setAnnouncementCounts(res.counts);
        if (res?.pagination) setAnnouncementPagination(res.pagination);
        if (res?.permissions) {
          setAnnouncementPermissions({
            view: Boolean(res.permissions.view),
            create: Boolean(res.permissions.create),
            edit: Boolean(res.permissions.edit),
            delete: Boolean(res.permissions.delete),
          });
        }
        setLastRefreshed(new Date());
        return true;
      } catch (err) {
        const msg = err.message || 'Unable to load announcements from server';
        setAnnouncementsError(msg);
        if (/forbidden|permission|unauthorized|denied/i.test(msg)) {
          setAnnouncements([]);
          setAnnouncementPermissions({ view: false, create: false, edit: false, delete: false });
        }
        showToast(msg);
        return false;
      } finally {
        setAnnouncementsLoading(false);
      }
    },
    [token, showToast]
  );

  // Ensure Admin Dashboard preview and Announcements page load live DB notices on mount in API mode
  useEffect(() => {
    if (isApiMode() && token) {
      refreshAnnouncements();
    }
  }, [token, refreshAnnouncements]);

  const createAnnouncement = useCallback(
    async (payload) => {
      const cleanTitle = String(payload.title || '').trim();
      const cleanDetail = String(payload.content ?? payload.detail ?? '').trim();

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await createAdminAnnouncement(
          {
            title: cleanTitle,
            content: cleanDetail,
            category: payload.category || 'General',
            audience: payload.audience || 'All',
            priority: payload.priority || 'Normal',
            status: payload.status || 'Draft',
            pinned: Boolean(payload.pinned),
            publishDate: payload.publishDate,
            expiryDate: payload.expiryDate || null,
          },
          token
        );
        const created = res?.announcement;
        if (!created) throw new Error('Server did not return the created announcement.');
        setAnnouncements((prev) => [created, ...prev]);
        setAnnouncementCounts((prev) =>
          prev
            ? {
                ...prev,
                total: (prev.total || 0) + 1,
                published: (prev.published || 0) + (created.status === 'Published' ? 1 : 0),
                pinned: (prev.pinned || 0) + (created.pinned ? 1 : 0),
                drafts: (prev.drafts || 0) + (created.status === 'Draft' ? 1 : 0),
                archived: (prev.archived || 0) + (created.status === 'Archived' ? 1 : 0),
              }
            : prev
        );
        showToast(`Announcement "${created.title}" created`);
        return created;
      }

      const nextId = announcements.reduce((max, a) => Math.max(max, Number(a.id) || 0), 0) + 1;
      const today = new Date().toISOString().slice(0, 10);
      const record = {
        id: nextId,
        title: cleanTitle,
        detail: cleanDetail,
        content: cleanDetail,
        category: payload.category || 'General',
        audience: payload.audience || 'All',
        priority: payload.priority || 'Normal',
        status: payload.status || 'Draft',
        pinned: Boolean(payload.pinned),
        publishDate: payload.publishDate || today,
        expiryDate: payload.expiryDate || '',
        author: user?.fullName || user?.firstName || 'Admin',
        updatedAt: today,
      };
      setAnnouncements((prev) => [record, ...prev]);
      logAdminAudit({
        module: 'Announcements',
        action: 'Created',
        target: record.title,
        description: `${record.category} notice (${record.status}) for ${record.audience}`,
        recordId: `ANN-${record.id}`,
      });
      showToast(`Announcement "${record.title}" created (session only)`);
      return record;
    },
    [announcements, user, token, showToast, logAdminAudit]
  );

  const updateAnnouncement = useCallback(
    async (id, payload) => {
      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminAnnouncement(
          id,
          {
            title: payload.title !== undefined ? String(payload.title).trim() : undefined,
            content:
              payload.content !== undefined || payload.detail !== undefined
                ? String(payload.content ?? payload.detail).trim()
                : undefined,
            category: payload.category,
            audience: payload.audience,
            priority: payload.priority,
            status: payload.status,
            pinned: payload.pinned,
            publishDate: payload.publishDate,
            expiryDate: payload.expiryDate === '' ? null : payload.expiryDate,
          },
          token
        );
        const updated = res?.announcement;
        if (!updated) throw new Error('Server did not return the updated announcement.');
        const prevItem = announcements.find((a) => a.id === id);
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? updated : a)));
        if (prevItem) {
          setAnnouncementCounts((prev) => {
            if (!prev) return prev;
            const next = { ...prev };
            if (prevItem.pinned !== updated.pinned) {
              next.pinned = Math.max(0, (next.pinned || 0) + (updated.pinned ? 1 : -1));
            }
            if (prevItem.status !== updated.status) {
              if (prevItem.status === 'Published') next.published = Math.max(0, (next.published || 0) - 1);
              if (prevItem.status === 'Draft') next.drafts = Math.max(0, (next.drafts || 0) - 1);
              if (prevItem.status === 'Archived') next.archived = Math.max(0, (next.archived || 0) - 1);
              if (updated.status === 'Published') next.published = (next.published || 0) + 1;
              if (updated.status === 'Draft') next.drafts = (next.drafts || 0) + 1;
              if (updated.status === 'Archived') next.archived = (next.archived || 0) + 1;
            }
            return next;
          });
        }
        showToast('Announcement updated');
        return updated;
      }

      const today = new Date().toISOString().slice(0, 10);
      const target = announcements.find((a) => a.id === id);
      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                ...payload,
                title: String(payload.title ?? a.title).trim(),
                detail: String(payload.detail ?? a.detail).trim(),
                content: String(payload.content ?? payload.detail ?? a.detail).trim(),
                updatedAt: today,
              }
            : a
        )
      );
      logAdminAudit({
        module: 'Announcements',
        action: 'Updated',
        target: String(payload.title ?? target?.title ?? `Announcement #${id}`).trim(),
        description: 'Announcement details modified',
        recordId: `ANN-${id}`,
      });
      showToast('Announcement updated (session only)');
    },
    [announcements, token, showToast, logAdminAudit]
  );

  const togglePinAnnouncement = useCallback(
    async (id) => {
      const target = announcements.find((a) => a.id === id);
      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await togglePinAdminAnnouncement(id, target ? !target.pinned : undefined, token);
        const updated = res?.announcement;
        if (!updated) throw new Error('Server did not return updated announcement.');
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? updated : a)));
        if (target && target.pinned !== updated.pinned) {
          setAnnouncementCounts((prev) =>
            prev
              ? {
                  ...prev,
                  pinned: Math.max(0, (prev.pinned || 0) + (updated.pinned ? 1 : -1)),
                }
              : prev
          );
        }
        showToast(updated.pinned ? 'Announcement pinned' : 'Announcement unpinned');
        return updated;
      }

      let nextPinned = false;
      setAnnouncements((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          nextPinned = !a.pinned;
          return { ...a, pinned: nextPinned, updatedAt: new Date().toISOString().slice(0, 10) };
        })
      );
      logAdminAudit({
        module: 'Announcements',
        action: nextPinned ? 'Pinned' : 'Unpinned',
        target: target?.title || `Announcement #${id}`,
        description: nextPinned ? 'Pinned to top of notices' : 'Removed pin status',
        recordId: `ANN-${id}`,
      });
      showToast(nextPinned ? 'Announcement pinned' : 'Announcement unpinned');
    },
    [announcements, token, showToast, logAdminAudit]
  );

  const setAnnouncementStatus = useCallback(
    async (id, status) => {
      if (!['Draft', 'Published', 'Archived'].includes(status)) return;
      const target = announcements.find((a) => a.id === id);

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res =
          status === 'Published'
            ? await publishAdminAnnouncement(id, token)
            : status === 'Archived'
              ? await archiveAdminAnnouncement(id, token)
              : await updateAdminAnnouncement(id, { status }, token);
        const updated = res?.announcement;
        if (!updated) throw new Error('Server did not return updated announcement.');
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? updated : a)));
        if (target && target.status !== updated.status) {
          setAnnouncementCounts((prev) => {
            if (!prev) return prev;
            const next = { ...prev };
            if (target.status === 'Published') next.published = Math.max(0, (next.published || 0) - 1);
            if (target.status === 'Draft') next.drafts = Math.max(0, (next.drafts || 0) - 1);
            if (target.status === 'Archived') next.archived = Math.max(0, (next.archived || 0) - 1);
            if (updated.status === 'Published') next.published = (next.published || 0) + 1;
            if (updated.status === 'Draft') next.drafts = (next.drafts || 0) + 1;
            if (updated.status === 'Archived') next.archived = (next.archived || 0) + 1;
            return next;
          });
        }
        showToast(`Announcement marked as ${updated.status}`);
        return updated;
      }

      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, status, updatedAt: new Date().toISOString().slice(0, 10) }
            : a
        )
      );
      logAdminAudit({
        module: 'Announcements',
        action: status,
        target: target?.title || `Announcement #${id}`,
        description: `Announcement status changed to ${status}`,
        recordId: `ANN-${id}`,
      });
      showToast(`Announcement marked as ${status} (session only)`);
    },
    [announcements, token, showToast, logAdminAudit]
  );

  const deleteAnnouncement = useCallback(
    async (id) => {
      const target = announcements.find((a) => a.id === id);
      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        await deleteAdminAnnouncement(id, token);
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        setAnnouncementCounts((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            total: Math.max(0, (prev.total || 0) - 1),
            drafts:
              target?.status === 'Draft' ? Math.max(0, (prev.drafts || 0) - 1) : prev.drafts,
            pinned: target?.pinned ? Math.max(0, (prev.pinned || 0) - 1) : prev.pinned,
            published:
              target?.status === 'Published'
                ? Math.max(0, (prev.published || 0) - 1)
                : prev.published,
            archived:
              target?.status === 'Archived'
                ? Math.max(0, (prev.archived || 0) - 1)
                : prev.archived,
          };
        });
        showToast(target ? `Deleted "${target.title}"` : 'Announcement deleted');
        return true;
      }

      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      logAdminAudit({
        module: 'Announcements',
        action: 'Deleted',
        target: target?.title || `Announcement #${id}`,
        description: 'Announcement removed from session state',
        recordId: `ANN-${id}`,
      });
      showToast(
        target
          ? `Deleted "${target.title}" (session only)`
          : 'Announcement deleted'
      );
      return true;
    },
    [announcements, token, showToast, logAdminAudit]
  );

  const refreshDepartments = useCallback(async () => {
    if (!isApiMode() || !token) {
      setLastRefreshed(new Date());
      return true;
    }
    setDepartmentsLoading(true);
    try {
      const res = await fetchAdminDepartments(token);
      if (Array.isArray(res?.departments)) {
        setRawDepartments(res.departments);
      } else {
        setRawDepartments([]);
      }
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load departments from server');
      return false;
    } finally {
      setDepartmentsLoading(false);
    }
  }, [token, showToast]);

  const departments = useMemo(() => {
    const empById = new Map(adminEmployees.map((e) => [e.id, e]));
    const totalEmp = adminEmployees.length;

    const mergedRaw = [...rawDepartments];
    if (!isApiMode()) {
      const knownNames = new Set(mergedRaw.map((d) => String(d.name || '').toLowerCase()));
      let autoId = mergedRaw.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0);
      adminEmployees.forEach((emp) => {
        const name = String(emp.department || '').trim();
        if (!name || name === 'Not provided' || knownNames.has(name.toLowerCase())) return;
        knownNames.add(name.toLowerCase());
        autoId += 1;
        mergedRaw.push({
          id: autoId,
          code: formatDepartmentCode(autoId),
          name,
          headId: null,
          description: 'Auto-discovered from employee records.',
          budget: 0,
          status: 'Active',
        });
      });
    }

    return mergedRaw.map((dept) => {
      const assigned = adminEmployees.filter(
        (e) =>
          (e.departmentId != null && e.departmentId === dept.id) ||
          (e.departmentId == null &&
            String(e.department || '').toLowerCase() === String(dept.name || '').toLowerCase())
      );
      const assignedIds = new Set(assigned.map((e) => e.id));
      const deptAtt = attendanceRecords.filter((r) => assignedIds.has(r.id));
      const deptPay = payrollRows.filter((r) => assignedIds.has(r.id));
      const headEmp = dept.headId ? empById.get(Number(dept.headId)) || null : null;

      return {
        ...dept,
        employeeCount: isApiMode() && !adminEmployees.length ? (dept.employeeCount ?? 0) : assigned.length,
        activeCount:
          isApiMode() && !adminEmployees.length
            ? (dept.activeCount ?? 0)
            : assigned.filter((e) => e.status === 'Active').length,
        share: totalEmp ? Math.round((assigned.length / totalEmp) * 100) : (dept.share ?? 0),
        headName: headEmp?.fullName || dept.headName || '',
        headAvatarUrl: headEmp?.avatarUrl || dept.headAvatarUrl || '',
        headCode: headEmp?.employeeCode || dept.headCode || '',
        avgAttendance: deptAtt.length
          ? Math.round(deptAtt.reduce((a, r) => a + (r.rate || 0), 0) / deptAtt.length)
          : (dept.avgAttendance ?? 0),
        netPayroll: deptPay.length
          ? Math.round(deptPay.reduce((a, r) => a + (r.netSalary || 0), 0) * 100) / 100
          : (dept.netPayroll ?? 0),
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      };
    });
  }, [rawDepartments, adminEmployees, attendanceRecords, payrollRows]);

  const createDepartment = useCallback(
    async (payload) => {
      const cleanCode = String(payload.code || '').trim().toUpperCase();
      const cleanName = String(payload.name || '').trim();
      const budget = Number(payload.budget) || 0;

      if (!cleanCode) throw new Error('Department code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Department name must be at least 2 characters.');
      }
      if (budget < 0 || Number.isNaN(budget)) {
        throw new Error('Budget must be a non-negative number.');
      }

      const headId = payload.headId ? Number(payload.headId) : null;
      const status = payload.status === 'Inactive' ? 'Inactive' : 'Active';

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await createAdminDepartment(
          {
            code: cleanCode,
            name: cleanName,
            headId,
            description: String(payload.description || '').trim(),
            budget,
            status,
          },
          token
        );
        const created = res?.department;
        if (!created) throw new Error('Server did not return the created department.');
        setRawDepartments((prev) => [...prev, created]);
        logAdminAudit({
          module: 'Departments',
          action: 'Created',
          target: created.name,
          description: `Created department ${created.code} (${created.status})`,
          recordId: created.code,
          persistence: 'API / Database',
        });
        showToast(`Department "${created.name}" created`);
        return created;
      }

      if (rawDepartments.some((d) => String(d.code).toUpperCase() === cleanCode)) {
        throw new Error(`Department code "${cleanCode}" already exists.`);
      }
      if (rawDepartments.some((d) => String(d.name).toLowerCase() === cleanName.toLowerCase())) {
        throw new Error(`Department "${cleanName}" already exists.`);
      }
      if (headId && !adminEmployees.some((e) => e.id === headId)) {
        throw new Error('Selected department head does not exist.');
      }

      const nextId = rawDepartments.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0) + 1;
      const created = {
        id: nextId,
        code: cleanCode,
        name: cleanName,
        headId,
        description: String(payload.description || '').trim(),
        budget,
        status,
      };
      setRawDepartments((prev) => [...prev, created]);
      logAdminAudit({
        module: 'Departments',
        action: 'Created',
        target: created.name,
        description: `Created department ${created.code} (${created.status})`,
        recordId: created.code,
        persistence: 'Session only',
      });
      showToast(`Department "${created.name}" created (session only)`);
      return created;
    },
    [rawDepartments, adminEmployees, token, logAdminAudit, showToast]
  );

  const updateDepartment = useCallback(
    async (deptId, payload) => {
      const existing = rawDepartments.find((d) => d.id === deptId);
      if (!existing) throw new Error('Department not found.');

      const cleanCode = String(payload.code ?? existing.code).trim().toUpperCase();
      const cleanName = String(payload.name ?? existing.name).trim();
      const budget = payload.budget === '' ? 0 : Number(payload.budget ?? existing.budget);
      const headId =
        payload.headId !== undefined
          ? payload.headId
            ? Number(payload.headId)
            : null
          : existing.headId;
      const status = payload.status === 'Inactive' ? 'Inactive' : 'Active';

      if (!cleanCode) throw new Error('Department code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Department name must be at least 2 characters.');
      }
      if (budget < 0 || Number.isNaN(budget)) {
        throw new Error('Budget must be a non-negative number.');
      }

      const isRenamed = cleanName !== existing.name;
      const headChanged = headId !== existing.headId;
      const affectedEmployees = adminEmployees.filter(
        (e) =>
          (e.departmentId != null && e.departmentId === deptId) ||
          String(e.department || '').toLowerCase() === existing.name.toLowerCase()
      );

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminDepartment(
          deptId,
          {
            code: cleanCode,
            name: cleanName,
            headId,
            description: String(payload.description ?? existing.description).trim(),
            budget,
            status,
          },
          token
        );
        const updated = res?.department;
        if (!updated) throw new Error('Server did not return the updated department.');
        setRawDepartments((prev) => prev.map((d) => (d.id === deptId ? updated : d)));

        if (isRenamed) {
          setAdminEmployees((prev) =>
            prev.map((emp) =>
              (emp.departmentId != null && emp.departmentId === deptId) ||
              String(emp.department || '').toLowerCase() === existing.name.toLowerCase()
                ? { ...emp, department: updated.name, departmentId: updated.id }
                : emp
            )
          );
          setRawDesignations((prev) =>
            prev.map((desig) =>
              desig.departmentId === deptId ||
              String(desig.department || '').toLowerCase() === existing.name.toLowerCase()
                ? { ...desig, department: updated.name, departmentId: updated.id }
                : desig
            )
          );
        }

        const syncedCount = res.updatedUsers ?? affectedEmployees.length;
        logAdminAudit({
          module: 'Departments',
          action: isRenamed ? 'Renamed' : headChanged ? 'Head Assigned' : 'Updated',
          target: isRenamed ? `${existing.name} → ${updated.name}` : updated.name,
          description: isRenamed
            ? `Renamed department and updated ${syncedCount} employee record(s)`
            : headChanged
              ? updated.headName
                ? `Department head set to ${updated.headName}`
                : 'Department head unassigned'
              : `Updated details for ${updated.code}`,
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(
          isRenamed
            ? `Renamed "${existing.name}" to "${updated.name}" (${syncedCount} employee(s) synced)`
            : `Department "${updated.name}" updated`
        );
        return updated;
      }

      if (
        rawDepartments.some(
          (d) => d.id !== deptId && String(d.code).toUpperCase() === cleanCode
        )
      ) {
        throw new Error(`Department code "${cleanCode}" is already used.`);
      }
      if (
        rawDepartments.some(
          (d) => d.id !== deptId && String(d.name).toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        throw new Error(`Department "${cleanName}" already exists.`);
      }
      if (headId && !adminEmployees.some((e) => e.id === headId)) {
        throw new Error('Selected department head does not exist.');
      }

      setRawDepartments((prev) =>
        prev.map((d) =>
          d.id === deptId
            ? {
                ...d,
                code: cleanCode,
                name: cleanName,
                headId,
                description: String(payload.description ?? d.description).trim(),
                budget,
                status,
              }
            : d
        )
      );

      if (isRenamed && affectedEmployees.length > 0) {
        setAdminEmployees((prev) =>
          prev.map((emp) =>
            String(emp.department || '').toLowerCase() === existing.name.toLowerCase()
              ? { ...emp, department: cleanName }
              : emp
          )
        );
      }
      if (isRenamed) {
        setRawDesignations((prev) =>
          prev.map((desig) =>
            String(desig.department || '').toLowerCase() === existing.name.toLowerCase()
              ? { ...desig, department: cleanName }
              : desig
          )
        );
      }

      if (isRenamed) {
        logAdminAudit({
          module: 'Departments',
          action: 'Renamed',
          target: `${existing.name} → ${cleanName}`,
          description: `Renamed department and updated ${affectedEmployees.length} employee record(s)`,
          recordId: cleanCode,
          persistence: 'Session only',
        });
      } else if (headChanged) {
        const headEmp = adminEmployees.find((e) => e.id === headId);
        logAdminAudit({
          module: 'Departments',
          action: 'Head Assigned',
          target: cleanName,
          description: headEmp
            ? `Department head set to ${headEmp.fullName}`
            : 'Department head unassigned',
          recordId: cleanCode,
          persistence: 'Session only',
        });
      } else {
        logAdminAudit({
          module: 'Departments',
          action: 'Updated',
          target: cleanName,
          description: `Updated details for ${cleanCode}`,
          recordId: cleanCode,
          persistence: 'Session only',
        });
      }

      showToast(
        isRenamed
          ? `Renamed "${existing.name}" to "${cleanName}" (${affectedEmployees.length} employee(s) synced)`
          : `Department "${cleanName}" updated (session only)`
      );
      return true;
    },
    [rawDepartments, adminEmployees, token, logAdminAudit, showToast]
  );

  const toggleDepartmentStatus = useCallback(
    async (deptId) => {
      const existing = rawDepartments.find((d) => d.id === deptId);
      if (!existing) return;
      const nextStatus = existing.status === 'Active' ? 'Inactive' : 'Active';

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminDepartmentStatus(deptId, nextStatus, token);
        const updated = res?.department;
        if (!updated) throw new Error('Server did not return the updated department.');
        setRawDepartments((prev) => prev.map((d) => (d.id === deptId ? updated : d)));
        logAdminAudit({
          module: 'Departments',
          action: `Status: ${updated.status}`,
          target: updated.name,
          description: `Department status set to ${updated.status}`,
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(`Department "${updated.name}" marked as ${updated.status}`);
        return updated;
      }

      setRawDepartments((prev) =>
        prev.map((d) => (d.id === deptId ? { ...d, status: nextStatus } : d))
      );
      logAdminAudit({
        module: 'Departments',
        action: `Status: ${nextStatus}`,
        target: existing.name,
        description: `Department status set to ${nextStatus}`,
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Department "${existing.name}" marked as ${nextStatus} (session only)`);
    },
    [rawDepartments, token, logAdminAudit, showToast]
  );

  const deleteDepartment = useCallback(
    async (deptId) => {
      const existing = rawDepartments.find((d) => d.id === deptId);
      if (!existing) return false;

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        await deleteAdminDepartment(deptId, token);
        setRawDepartments((prev) => prev.filter((d) => d.id !== deptId));
        logAdminAudit({
          module: 'Departments',
          action: 'Deleted',
          target: existing.name,
          description: `Deleted empty department ${existing.code}`,
          recordId: existing.code,
          persistence: 'API / Database',
        });
        showToast(`Department "${existing.name}" deleted`);
        return true;
      }

      const assignedCount = adminEmployees.filter(
        (e) => String(e.department || '').toLowerCase() === existing.name.toLowerCase()
      ).length;
      if (assignedCount > 0) {
        const msg = `Cannot delete "${existing.name}" while ${assignedCount} employee(s) are assigned. Reassign them first or mark Inactive.`;
        showToast(msg);
        throw new Error(msg);
      }
      setRawDepartments((prev) => prev.filter((d) => d.id !== deptId));
      logAdminAudit({
        module: 'Departments',
        action: 'Deleted',
        target: existing.name,
        description: `Deleted empty department ${existing.code}`,
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Department "${existing.name}" deleted (session only)`);
      return true;
    },
    [rawDepartments, adminEmployees, token, logAdminAudit, showToast]
  );

  const assignEmployeeDepartment = useCallback(
    async (employeeId, targetDepartmentName) => {
      const emp = adminEmployees.find((e) => e.id === Number(employeeId));
      if (!emp) throw new Error('Employee not found.');
      const cleanDept = String(targetDepartmentName || '').trim();
      const targetDept = departments.find(
        (d) => d.name.toLowerCase() === cleanDept.toLowerCase()
      );
      if (!targetDept) throw new Error('Target department not found.');
      if (targetDept.status !== 'Active') {
        throw new Error(`Cannot assign employees to inactive department "${targetDept.name}".`);
      }
      if (String(emp.department || '').toLowerCase() === targetDept.name.toLowerCase()) {
        return emp;
      }

      const prevDept = emp.department || 'Unassigned';
      // Reuse editEmployee so API mode updates PATCH /api/admin/employees/:id atomically
      const updated = await editEmployee(emp.id, {
        ...emp,
        department: targetDept.name,
        departmentId: targetDept.id,
        designationId: null,
      });

      logAdminAudit({
        module: 'Departments',
        action: 'Employee Reassigned',
        target: `${emp.fullName} (${emp.employeeCode})`,
        description: `Moved from ${prevDept} to ${targetDept.name}`,
        recordId: targetDept.code,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      return updated;
    },
    [adminEmployees, departments, editEmployee, logAdminAudit]
  );

  const refreshDesignations = useCallback(async () => {
    if (!isApiMode() || !token) {
      setLastRefreshed(new Date());
      return true;
    }
    setDesignationsLoading(true);
    try {
      const res = await fetchAdminDesignations(token);
      if (Array.isArray(res?.designations)) {
        setRawDesignations(res.designations);
      } else {
        setRawDesignations([]);
      }
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load designations from server');
      return false;
    } finally {
      setDesignationsLoading(false);
    }
  }, [token, showToast]);

  // Populate persistent DB departments & designations for all Admin routes (e.g. Employee/User dropdowns)
  useEffect(() => {
    if (isApiMode() && token) {
      refreshDepartments();
      refreshDesignations();
    }
  }, [token, refreshDepartments, refreshDesignations]);

  const designations = useMemo(() => {
    const mergedRaw = [...rawDesignations];
    if (!isApiMode()) {
      const known = new Set(
        mergedRaw.map(
          (d) => `${String(d.department || '').toLowerCase()}|${String(d.name || '').toLowerCase()}`
        )
      );
      let autoId = mergedRaw.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0);
      adminEmployees.forEach((emp) => {
        const name = String(emp.designation || '').trim();
        const dept = String(emp.department || '').trim();
        if (!name || name === 'Not provided' || !dept || dept === 'Not provided') return;
        const key = `${dept.toLowerCase()}|${name.toLowerCase()}`;
        if (known.has(key)) return;
        known.add(key);
        autoId += 1;
        mergedRaw.push({
          id: autoId,
          code: formatDesignationCode(autoId),
          name,
          description: 'Auto-discovered from employee records.',
          department: dept,
          level: 'Mid',
          minSalary: emp.monthlySalary || 0,
          maxSalary: emp.monthlySalary || 0,
          status: 'Active',
          createdAt: emp.joiningDate || new Date().toISOString().slice(0, 10),
        });
      });
    }

    return mergedRaw.map((desig) => {
      const assigned = adminEmployees.filter(
        (e) =>
          (e.designationId != null && e.designationId === desig.id) ||
          (e.designationId == null &&
            String(e.designation || '').toLowerCase() === String(desig.name || '').toLowerCase() &&
            String(e.department || '').toLowerCase() === String(desig.department || '').toLowerCase())
      );
      return {
        ...desig,
        employeeCount: isApiMode() && !adminEmployees.length ? (desig.employeeCount ?? 0) : assigned.length,
        activeCount:
          isApiMode() && !adminEmployees.length
            ? (desig.activeCount ?? 0)
            : assigned.filter((e) => e.status === 'Active').length,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      };
    });
  }, [rawDesignations, adminEmployees]);

  const createDesignation = useCallback(
    async (payload) => {
      const cleanCode = String(payload.code || '').trim().toUpperCase();
      const cleanName = String(payload.name || '').trim();
      const deptName = String(payload.department || '').trim();
      const minSalary = Number(payload.minSalary);
      const maxSalary = Number(payload.maxSalary);

      if (!cleanCode) throw new Error('Designation code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Designation name must be at least 2 characters.');
      }
      const deptObj = departments.find(
        (d) =>
          (payload.departmentId != null && d.id === Number(payload.departmentId)) ||
          d.name.toLowerCase() === deptName.toLowerCase()
      );
      if (!deptObj) throw new Error('Selected department does not exist.');
      if (deptObj.status !== 'Active') {
        throw new Error(`Cannot create a designation under inactive department "${deptObj.name}".`);
      }
      if (Number.isNaN(minSalary) || minSalary < 0) {
        throw new Error('Minimum salary cannot be negative.');
      }
      if (Number.isNaN(maxSalary) || maxSalary < minSalary) {
        throw new Error('Maximum salary must be greater than or equal to minimum salary.');
      }

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await createAdminDesignation(
          {
            code: cleanCode,
            name: cleanName,
            description: String(payload.description || '').trim(),
            departmentId: deptObj.id,
            department: deptObj.name,
            level: payload.level || 'Mid',
            minSalary,
            maxSalary,
            status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
          },
          token
        );
        const created = res?.designation;
        if (!created) throw new Error('Server did not return the created designation.');
        setRawDesignations((prev) => [...prev, created]);
        logAdminAudit({
          module: 'Designations',
          action: 'Created',
          target: `${created.name} (${created.department})`,
          description: `Created ${created.code} · ${created.level} · ₹${minSalary.toLocaleString('en-IN')}–₹${maxSalary.toLocaleString('en-IN')}`,
          recordId: created.code,
          persistence: 'API / Database',
        });
        showToast(`Designation "${created.name}" created`);
        return created;
      }

      if (rawDesignations.some((d) => String(d.code).toUpperCase() === cleanCode)) {
        throw new Error(`Designation code "${cleanCode}" already exists.`);
      }
      if (
        rawDesignations.some(
          (d) =>
            String(d.name).toLowerCase() === cleanName.toLowerCase() &&
            String(d.department).toLowerCase() === deptObj.name.toLowerCase()
        )
      ) {
        throw new Error(`Designation "${cleanName}" already exists in ${deptObj.name}.`);
      }

      const nextId = rawDesignations.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0) + 1;
      const created = {
        id: nextId,
        code: cleanCode,
        name: cleanName,
        description: String(payload.description || '').trim(),
        department: deptObj.name,
        level: payload.level || 'Mid',
        minSalary,
        maxSalary,
        status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setRawDesignations((prev) => [...prev, created]);
      logAdminAudit({
        module: 'Designations',
        action: 'Created',
        target: `${created.name} (${created.department})`,
        description: `Created ${created.code} · ${created.level} · ₹${minSalary.toLocaleString('en-IN')}–₹${maxSalary.toLocaleString('en-IN')}`,
        recordId: created.code,
        persistence: 'Session only',
      });
      showToast(`Designation "${created.name}" created (session only)`);
      return created;
    },
    [rawDesignations, departments, token, logAdminAudit, showToast]
  );

  const updateDesignation = useCallback(
    async (desigId, payload) => {
      const existing = rawDesignations.find((d) => d.id === desigId);
      if (!existing) throw new Error('Designation not found.');

      const cleanCode = String(payload.code ?? existing.code).trim().toUpperCase();
      const cleanName = String(payload.name ?? existing.name).trim();
      const deptName = String(payload.department ?? existing.department).trim();
      const minSalary = Number(payload.minSalary ?? existing.minSalary);
      const maxSalary = Number(payload.maxSalary ?? existing.maxSalary);

      if (!cleanCode) throw new Error('Designation code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Designation name must be at least 2 characters.');
      }
      const deptObj = departments.find(
        (d) =>
          (payload.departmentId != null && d.id === Number(payload.departmentId)) ||
          d.name.toLowerCase() === deptName.toLowerCase()
      );
      if (!deptObj) throw new Error('Selected department does not exist.');
      if (
        deptObj.status !== 'Active' &&
        deptObj.name.toLowerCase() !== existing.department.toLowerCase()
      ) {
        throw new Error(`Cannot move designation to inactive department "${deptObj.name}".`);
      }
      if (Number.isNaN(minSalary) || minSalary < 0) {
        throw new Error('Minimum salary cannot be negative.');
      }
      if (Number.isNaN(maxSalary) || maxSalary < minSalary) {
        throw new Error('Maximum salary must be greater than or equal to minimum salary.');
      }

      const nameChanged = cleanName.toLowerCase() !== existing.name.toLowerCase();
      const deptChanged = deptObj.name.toLowerCase() !== existing.department.toLowerCase();
      const affectedEmployees = adminEmployees.filter(
        (e) =>
          (e.designationId != null && e.designationId === desigId) ||
          (String(e.designation || '').toLowerCase() === existing.name.toLowerCase() &&
            String(e.department || '').toLowerCase() === existing.department.toLowerCase())
      );

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminDesignation(
          desigId,
          {
            code: cleanCode,
            name: cleanName,
            description: String(payload.description ?? existing.description).trim(),
            departmentId: deptObj.id,
            department: deptObj.name,
            level: payload.level || existing.level,
            minSalary,
            maxSalary,
            status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
          },
          token
        );
        const updated = res?.designation;
        if (!updated) throw new Error('Server did not return the updated designation.');
        setRawDesignations((prev) => prev.map((d) => (d.id === desigId ? updated : d)));

        if (nameChanged || deptChanged) {
          setAdminEmployees((prev) =>
            prev.map((emp) =>
              (emp.designationId != null && emp.designationId === desigId) ||
              (String(emp.designation || '').toLowerCase() === existing.name.toLowerCase() &&
                String(emp.department || '').toLowerCase() === existing.department.toLowerCase())
                ? {
                    ...emp,
                    designation: updated.name,
                    designationId: updated.id,
                    department: updated.department,
                    departmentId: updated.departmentId,
                  }
                : emp
            )
          );
        }

        const syncedCount = res.updatedUsers ?? affectedEmployees.length;
        logAdminAudit({
          module: 'Designations',
          action: nameChanged || deptChanged ? 'Renamed' : 'Updated',
          target: nameChanged || deptChanged
            ? `${existing.name} → ${updated.name}`
            : `${updated.name} (${updated.department})`,
          description: nameChanged || deptChanged
            ? `Updated ${syncedCount} employee record(s)`
            : `Updated details for ${updated.code}`,
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(
          nameChanged || deptChanged
            ? `Updated "${updated.name}" (${syncedCount} employee(s) synced)`
            : `Designation "${updated.name}" updated`
        );
        return updated;
      }

      if (
        rawDesignations.some(
          (d) => d.id !== desigId && String(d.code).toUpperCase() === cleanCode
        )
      ) {
        throw new Error(`Designation code "${cleanCode}" is already taken.`);
      }
      if (
        rawDesignations.some(
          (d) =>
            d.id !== desigId &&
            String(d.name).toLowerCase() === cleanName.toLowerCase() &&
            String(d.department).toLowerCase() === deptObj.name.toLowerCase()
        )
      ) {
        throw new Error(`Designation "${cleanName}" already exists in ${deptObj.name}.`);
      }

      setRawDesignations((prev) =>
        prev.map((d) =>
          d.id === desigId
            ? {
                ...d,
                code: cleanCode,
                name: cleanName,
                description: String(payload.description ?? d.description).trim(),
                department: deptObj.name,
                level: payload.level || d.level,
                minSalary,
                maxSalary,
                status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
              }
            : d
        )
      );

      if ((nameChanged || deptChanged) && affectedEmployees.length > 0) {
        setAdminEmployees((prev) =>
          prev.map((emp) =>
            String(emp.designation || '').toLowerCase() === existing.name.toLowerCase() &&
            String(emp.department || '').toLowerCase() === existing.department.toLowerCase()
              ? { ...emp, designation: cleanName, department: deptObj.name }
              : emp
          )
        );
      }

      if (nameChanged || deptChanged) {
        logAdminAudit({
          module: 'Designations',
          action: 'Renamed',
          target: `${existing.name} → ${cleanName}`,
          description: `Updated ${affectedEmployees.length} employee record(s)`,
          recordId: cleanCode,
          persistence: 'Session only',
        });
      } else {
        logAdminAudit({
          module: 'Designations',
          action: 'Updated',
          target: `${cleanName} (${deptObj.name})`,
          description: `Updated details for ${cleanCode}`,
          recordId: cleanCode,
          persistence: 'Session only',
        });
      }

      showToast(
        nameChanged || deptChanged
          ? `Updated "${cleanName}" (${affectedEmployees.length} employee(s) synced)`
          : `Designation "${cleanName}" updated (session only)`
      );
      return true;
    },
    [rawDesignations, departments, adminEmployees, token, logAdminAudit, showToast]
  );

  const toggleDesignationStatus = useCallback(
    async (desigId) => {
      const existing = rawDesignations.find((d) => d.id === desigId);
      if (!existing) return;
      const nextStatus = existing.status === 'Active' ? 'Inactive' : 'Active';

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminDesignationStatus(desigId, nextStatus, token);
        const updated = res?.designation;
        if (!updated) throw new Error('Server did not return the updated designation.');
        setRawDesignations((prev) => prev.map((d) => (d.id === desigId ? updated : d)));
        logAdminAudit({
          module: 'Designations',
          action: 'Status Changed',
          target: `${updated.name} (${updated.department})`,
          description: `Designation status set to ${updated.status}`,
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(`Designation "${updated.name}" marked as ${updated.status}`);
        return updated;
      }

      setRawDesignations((prev) =>
        prev.map((d) => (d.id === desigId ? { ...d, status: nextStatus } : d))
      );
      logAdminAudit({
        module: 'Designations',
        action: 'Status Changed',
        target: `${existing.name} (${existing.department})`,
        description: `Designation status set to ${nextStatus}`,
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Designation "${existing.name}" marked as ${nextStatus} (session only)`);
    },
    [rawDesignations, token, logAdminAudit, showToast]
  );

  const deleteDesignation = useCallback(
    async (desigId) => {
      const existing = rawDesignations.find((d) => d.id === desigId);
      if (!existing) return false;

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        await deleteAdminDesignation(desigId, token);
        setRawDesignations((prev) => prev.filter((d) => d.id !== desigId));
        logAdminAudit({
          module: 'Designations',
          action: 'Deleted',
          target: `${existing.name} (${existing.department})`,
          description: `Deleted unused designation ${existing.code}`,
          recordId: existing.code,
          persistence: 'API / Database',
        });
        showToast(`Designation "${existing.name}" deleted`);
        return true;
      }

      const assignedCount = adminEmployees.filter(
        (e) =>
          String(e.designation || '').toLowerCase() === existing.name.toLowerCase() &&
          String(e.department || '').toLowerCase() === existing.department.toLowerCase()
      ).length;
      if (assignedCount > 0) {
        const msg = `Cannot delete "${existing.name}" while ${assignedCount} employee(s) are assigned. Reassign them first or mark Inactive.`;
        showToast(msg);
        throw new Error(msg);
      }
      setRawDesignations((prev) => prev.filter((d) => d.id !== desigId));
      logAdminAudit({
        module: 'Designations',
        action: 'Deleted',
        target: `${existing.name} (${existing.department})`,
        description: `Deleted unused designation ${existing.code}`,
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Designation "${existing.name}" deleted (session only)`);
      return true;
    },
    [rawDesignations, adminEmployees, token, logAdminAudit, showToast]
  );

  const assignEmployeeDesignation = useCallback(
    async (employeeId, targetDesignationId) => {
      const emp = adminEmployees.find((e) => e.id === Number(employeeId));
      if (!emp) throw new Error('Employee not found.');
      const target = designations.find((d) => d.id === Number(targetDesignationId));
      if (!target) throw new Error('Target designation not found.');
      if (target.status !== 'Active') {
        throw new Error(`Cannot assign employees to inactive designation "${target.name}".`);
      }

      const prevLabel = `${emp.designation || '—'} (${emp.department || '—'})`;
      const isReassign =
        Boolean(emp.designation) && emp.designation !== 'Not provided';

      // Reuse editEmployee so API mode updates PATCH /api/admin/employees/:id atomically
      const updated = await editEmployee(emp.id, {
        ...emp,
        designation: target.name,
        designationId: target.id,
        department: target.department,
        departmentId: target.departmentId ?? null,
      });

      logAdminAudit({
        module: 'Designations',
        action: isReassign ? 'Employee Reassigned' : 'Employee Assigned',
        target: `${emp.fullName} (${emp.employeeCode})`,
        description: `${prevLabel} → ${target.name} (${target.department})`,
        recordId: target.code,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      return updated;
    },
    [adminEmployees, designations, editEmployee, logAdminAudit]
  );

  const refreshUsersAndInvitations = useCallback(async () => {
    if (!isApiMode() || !token) {
      setLastRefreshed(new Date());
      return true;
    }
    setUsersLoading(true);
    try {
      const [, inviteRes, rolesRes, permsRes] = await Promise.all([
        refreshEmployees(),
        fetchAdminInvitations(token),
        fetchAdminRoles(token),
        fetchAdminPermissions(token),
      ]);
      if (Array.isArray(inviteRes?.invitations)) {
        setApiInvitations(inviteRes.invitations);
      }
      if (Array.isArray(rolesRes?.roles)) {
        setRawRoles(rolesRes.roles);
      } else {
        setRawRoles([]);
      }
      if (Array.isArray(permsRes?.permissions)) {
        setApiPermissions(permsRes);
      }
      setLastRefreshed(new Date());
      return true;
    } catch (err) {
      showToast(err.message || 'Unable to load users, roles, and permissions from server');
      return false;
    } finally {
      setUsersLoading(false);
    }
  }, [token, refreshEmployees, showToast]);

  const adminInvitations = useMemo(() => {
    if (Array.isArray(apiInvitations)) return apiInvitations;
    const workspaceList = invitations.map((inv) => ({
      id: inv.id,
      email: inv.email,
      department: inv.department || '—',
      designation: inv.jobTitle || '—',
      access: inv.access === 'employee' ? 'user' : inv.access || 'user',
      customRoleName: inv.access === 'admin' ? 'Admin' : inv.access === 'hr' ? 'HR Executive' : 'Employee',
      status: inv.status || 'Pending',
      expiresAt: '7 days',
      createdAt: new Date().toISOString().slice(0, 10),
      persistence: 'Session only',
    }));
    return [...demoAdminInvites, ...workspaceList];
  }, [apiInvitations, invitations, demoAdminInvites]);

  const adminUsers = useMemo(() => {
    const rolesById = new Map(rawRoles.map((r) => [r.id, r]));
    const rolesByName = new Map(rawRoles.map((r) => [r.name.toLowerCase(), r]));

    return adminEmployees.map((emp) => {
      let matchedRole = null;
      if (isApiMode()) {
        matchedRole =
          (emp.customRoleId != null && rolesById.get(Number(emp.customRoleId))) ||
          (emp.customRoleName && rolesByName.get(emp.customRoleName.toLowerCase())) ||
          null;
      } else {
        const meta = ADMIN_USER_META[emp.fullName] || {};
        const overrideRoleId = userRoleOverrides[emp.id];
        matchedRole =
          (overrideRoleId && rolesById.get(overrideRoleId)) ||
          (meta.customRoleName && rolesByName.get(meta.customRoleName.toLowerCase())) ||
          rawRoles.find((r) => r.systemRole === emp.role) ||
          rawRoles[rawRoles.length - 1] ||
          null;
      }

      const isRevoked = !isApiMode() && Boolean(revokedUserMap[emp.id]);
      const accessStatus = isRevoked
        ? 'Revoked'
        : emp.status === 'Inactive'
          ? 'Inactive'
          : 'Active';

      const meta = isApiMode() ? {} : ADMIN_USER_META[emp.fullName] || {};
      const realLastLogin = emp.lastLoginAt
        ? new Date(emp.lastLoginAt).toLocaleString('en-IN')
        : null;
      return {
        ...emp,
        customRoleId: matchedRole?.id ?? emp.customRoleId ?? null,
        customRoleName:
          matchedRole?.name ||
          emp.customRoleName ||
          (emp.role === 'admin' ? 'Admin' : emp.role === 'hr' ? 'HR Executive' : 'Employee'),
        effectivePermissions: matchedRole?.permissions || {},
        accessStatus,
        isRevoked,
        lastLogin: isApiMode()
          ? realLastLogin || 'Never logged in'
          : meta.lastLogin || 'Never logged in',
        accountCreated: emp.joiningDate || '—',
      };
    });
  }, [adminEmployees, rawRoles, userRoleOverrides, revokedUserMap]);

  const roles = useMemo(() => {
    return rawRoles.map((role) => {
      const assignedUsers = adminUsers.filter((u) => u.customRoleId === role.id);
      const totalPermCount = Object.values(role.permissions || {}).reduce(
        (acc, actions) => acc + (Array.isArray(actions) ? actions.length : 0),
        0
      );
      const readOnlyCount = Object.values(role.permissions || {}).filter(
        (actions) => Array.isArray(actions) && actions.includes('View')
      ).length;
      return {
        ...role,
        userCount: assignedUsers.length,
        totalPermCount,
        moduleCount: readOnlyCount,
      };
    });
  }, [rawRoles, adminUsers]);

  const inviteUser = useCallback(
    async ({ email, fullName = '', department, designation, systemRole = 'user', customRoleId = null }) => {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Enter a valid email address.');
      }
      if (adminUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error(`An account with email "${cleanEmail}" already exists.`);
      }
      if (
        adminInvitations.some(
          (i) => i.email.toLowerCase() === cleanEmail && i.status === 'Pending'
        )
      ) {
        throw new Error(`A pending invitation already exists for "${cleanEmail}".`);
      }

      // Privilege-escalation guard: caller cannot assign a system role higher than their own
      const allowedRoles = user?.role === 'admin' ? ['user', 'hr', 'admin'] : [];
      if (!allowedRoles.includes(systemRole)) {
        throw new Error('You do not have permission to assign this system role.');
      }

      const customRole = customRoleId ? rawRoles.find((r) => r.id === Number(customRoleId)) : null;
      const effectiveRole = customRole?.systemRole || systemRole;

      if (isApiMode() && token) {
        const res = await createAdminInvitation(
          { email: cleanEmail, access: effectiveRole, department, jobTitle: designation },
          token
        );
        if (res?.invitation) {
          setApiInvitations((prev) => [res.invitation, ...(Array.isArray(prev) ? prev : [])]);
        }
        logAdminAudit({
          module: 'User & Roles',
          action: 'Invitation Created',
          target: cleanEmail,
          description: `Invited as ${effectiveRole}${department ? ` (${department} / ${designation || '—'})` : ''}`,
          recordId: res?.invitation?.id ? `INV-${res.invitation.id}` : '',
          persistence: 'API / Database',
        });
        showToast(`Invitation created for ${cleanEmail}`);
        return res?.invitation;
      }

      const nextId = Date.now();
      const entry = {
        id: nextId,
        email: cleanEmail,
        fullName: String(fullName || '').trim(),
        department: department || 'General',
        designation: designation || 'Employee',
        access: effectiveRole,
        customRoleName: customRole?.name || (effectiveRole === 'admin' ? 'Admin' : effectiveRole === 'hr' ? 'HR Executive' : 'Employee'),
        status: 'Pending',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        createdAt: new Date().toISOString().slice(0, 10),
        persistence: 'Session only',
      };
      setDemoAdminInvites((prev) => [entry, ...prev]);
      logAdminAudit({
        module: 'User & Roles',
        action: 'Invitation Created',
        target: cleanEmail,
        description: `Invited as ${entry.customRoleName} (${entry.access}) — ${entry.department}`,
        recordId: `INV-${nextId}`,
        persistence: 'Session only',
      });
      showToast(`Invitation created for ${cleanEmail} (session only)`);
      return entry;
    },
    [adminUsers, adminInvitations, user, rawRoles, token, logAdminAudit, showToast]
  );

  const revokeInvitation = useCallback(
    async (inviteId) => {
      const target = adminInvitations.find((i) => i.id === inviteId);
      if (!target) return false;

      if (isApiMode() && token) {
        await revokeAdminInvitation(inviteId, token);
        setApiInvitations((prev) =>
          Array.isArray(prev) ? prev.filter((i) => i.id !== inviteId) : prev
        );
      } else {
        setDemoAdminInvites((prev) => prev.filter((i) => i.id !== inviteId));
      }

      logAdminAudit({
        module: 'User & Roles',
        action: 'Invitation Revoked',
        target: target.email,
        description: 'Pending invitation cancelled',
        recordId: `INV-${inviteId}`,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      showToast(`Invitation for ${target.email} revoked`);
      return true;
    },
    [adminInvitations, token, logAdminAudit, showToast]
  );

  const updateUserRecord = useCallback(
    async (userId, payload) => {
      const target = adminUsers.find((u) => u.id === userId);
      if (!target) throw new Error('User not found.');

      const customRole = payload.customRoleId
        ? rawRoles.find((r) => r.id === Number(payload.customRoleId))
        : null;
      const nextSystemRole = customRole?.systemRole || payload.role || target.role;

      if (!['user', 'hr', 'admin'].includes(nextSystemRole)) {
        throw new Error('Invalid system role.');
      }

      if (isApiMode() && token) {
        const res = await updateAdminUser(
          userId,
          {
            fullName: payload.fullName ?? target.fullName,
            email: payload.email ?? target.email,
            department: payload.department ?? target.department,
            designation: payload.designation ?? target.designation,
            customRoleId: customRole ? customRole.id : (payload.customRoleId ?? target.customRoleId ?? null),
            role: nextSystemRole,
            status:
              payload.accessStatus === 'Inactive'
                ? 'Inactive'
                : target.status === 'Inactive'
                  ? 'Active'
                  : target.status,
          },
          token
        );
        const updatedEmp = res?.employee
          ? {
              ...res.employee,
              status: normalizeEmployeeStatus(res.employee.status || res.employee.employmentStatus),
            }
          : null;
        if (updatedEmp) {
          setAdminEmployees((prev) => prev.map((e) => (e.id === userId ? updatedEmp : e)));
        }
        const roleChanged =
          (customRole && customRole.id !== target.customRoleId) ||
          nextSystemRole !== target.role;
        logAdminAudit({
          module: 'User & Roles',
          action: roleChanged ? 'User Role Changed' : 'User Updated',
          target: `${updatedEmp?.fullName || payload.fullName || target.fullName} (${target.employeeCode})`,
          description: roleChanged
            ? `Role updated to ${updatedEmp?.customRoleName || customRole?.name || nextSystemRole} (backend: ${updatedEmp?.role || nextSystemRole})`
            : 'User profile & access details updated',
          recordId: target.employeeCode,
          persistence: 'API / Database',
        });
        showToast(`Updated "${updatedEmp?.fullName || target.fullName}"`);
        return true;
      }

      await editEmployee(userId, {
        ...target,
        fullName: payload.fullName ?? target.fullName,
        email: payload.email ?? target.email,
        department: payload.department ?? target.department,
        designation: payload.designation ?? target.designation,
        role: nextSystemRole,
        status:
          payload.accessStatus === 'Inactive'
            ? 'Inactive'
            : target.status === 'Inactive'
              ? 'Active'
              : target.status,
      });

      const roleChanged =
        (customRole && customRole.id !== target.customRoleId) ||
        nextSystemRole !== target.role;

      if (customRole) {
        setUserRoleOverrides((prev) => ({ ...prev, [userId]: customRole.id }));
      }
      if (payload.accessStatus === 'Active') {
        setRevokedUserMap((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
      }

      logAdminAudit({
        module: 'User & Roles',
        action: roleChanged ? 'User Role Changed' : 'User Updated',
        target: `${payload.fullName || target.fullName} (${target.employeeCode})`,
        description: roleChanged
          ? `Role updated to ${customRole?.name || nextSystemRole} (backend: ${nextSystemRole})`
          : 'User profile & access details updated',
        recordId: target.employeeCode,
        persistence: 'Session only',
      });
      return true;
    },
    [adminUsers, rawRoles, token, editEmployee, logAdminAudit, showToast]
  );

  const toggleUserAccessStatus = useCallback(
    async (userId, nextStatus) => {
      const target = adminUsers.find((u) => u.id === userId);
      if (!target) throw new Error('User not found.');
      const mapped = nextStatus === 'Active' ? 'Active' : 'Inactive';

      if (isApiMode() && token) {
        await updateAdminUserStatus(userId, mapped, token);
      }
      await changeEmployeeStatus(userId, mapped, 'Updated from User & Role Management');

      if (mapped === 'Active') {
        setRevokedUserMap((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
      }

      logAdminAudit({
        module: 'User & Roles',
        action: mapped === 'Active' ? 'User Activated' : 'User Deactivated',
        target: `${target.fullName} (${target.employeeCode})`,
        description: `Account access status set to ${mapped}`,
        recordId: target.employeeCode,
        persistence: isApiMode() ? 'API / Database' : 'Session only',
      });
      return true;
    },
    [adminUsers, token, changeEmployeeStatus, logAdminAudit]
  );

  const revokeUserAccess = useCallback(
    async (userId) => {
      const target = adminUsers.find((u) => u.id === userId);
      if (!target) throw new Error('User not found.');

      const isSelf =
        Boolean(user?.email) && target.email?.toLowerCase() === user.email.toLowerCase();
      if (isSelf) {
        throw new Error('You cannot revoke your own active Admin access.');
      }

      const activeAdmins = adminUsers.filter(
        (u) => u.role === 'admin' && u.accessStatus === 'Active'
      );
      if (target.role === 'admin' && target.accessStatus === 'Active' && activeAdmins.length <= 1) {
        throw new Error('Cannot revoke access for the last active Admin.');
      }

      if (isApiMode() && token) {
        await updateAdminUserStatus(userId, 'Inactive', token);
        setAdminEmployees((prev) =>
          prev.map((e) =>
            e.id === userId ? { ...e, status: 'Inactive', employmentStatus: 'exited' } : e
          )
        );
        logAdminAudit({
          module: 'User & Roles',
          action: 'User Access Revoked',
          target: `${target.fullName} (${target.employeeCode})`,
          description: 'Account deactivated and all active server sessions revoked',
          recordId: target.employeeCode,
          persistence: 'API / Database',
        });
        showToast(`Access and active sessions revoked for ${target.fullName}`);
        return true;
      }

      await changeEmployeeStatus(userId, 'Inactive', 'Access revoked by Admin');
      setRevokedUserMap((prev) => ({ ...prev, [userId]: true }));

      logAdminAudit({
        module: 'User & Roles',
        action: 'User Access Revoked',
        target: `${target.fullName} (${target.employeeCode})`,
        description: 'Account deactivated and session access flagged revoked',
        recordId: target.employeeCode,
        persistence: 'Session only',
      });
      showToast(`Access revoked for ${target.fullName}`);
      return true;
    },
    [adminUsers, user, token, changeEmployeeStatus, logAdminAudit, showToast]
  );

  const listUserSessions = useCallback(
    async (userId) => {
      if (!isApiMode() || !token) return { sessions: [] };
      return fetchAdminUserSessions(userId, token);
    },
    [token]
  );

  const revokeSingleSession = useCallback(
    async (sessionId, targetName = 'User') => {
      if (!isApiMode() || !token) {
        throw new Error('Server session revocation requires API mode.');
      }
      const res = await revokeAdminSession(sessionId, token);
      logAdminAudit({
        module: 'User & Roles',
        action: 'Session Revoked',
        target: targetName,
        description: `Revoked session ${String(sessionId).slice(0, 8)}…`,
        recordId: String(sessionId).slice(0, 8),
        persistence: 'API / Database',
      });
      showToast('Session revoked');
      return res;
    },
    [token, logAdminAudit, showToast]
  );

  const revokeAllSessions = useCallback(
    async (userId, targetName = 'User') => {
      if (!isApiMode() || !token) {
        throw new Error('Server session revocation requires API mode.');
      }
      const res = await revokeAllAdminUserSessions(userId, token);
      logAdminAudit({
        module: 'User & Roles',
        action: 'Sessions Revoked',
        target: targetName,
        description: `Revoked ${res?.revokedCount ?? 0} active session(s)`,
        recordId: `USR-${userId}`,
        persistence: 'API / Database',
      });
      showToast(`Revoked ${res?.revokedCount ?? 0} active session(s) for ${targetName}`);
      return res;
    },
    [token, logAdminAudit, showToast]
  );

  const requestPasswordReset = useCallback(
    async (userId) => {
      const target = adminUsers.find((u) => u.id === userId);
      if (!target) throw new Error('User not found.');

      if (isApiMode() && token) {
        const res = await requestAdminPasswordReset(userId, token);
        logAdminAudit({
          module: 'User & Roles',
          action: 'Password Reset Requested',
          target: `${target.fullName} (${target.employeeCode})`,
          description: res?.emailSent
            ? 'Password reset token hashed & email sent via SMTP (no token logged)'
            : `Password reset token created; email NOT sent (${res?.deliveryStatus || 'SMTP_ERROR'})`,
          recordId: target.employeeCode,
          persistence: 'API / Database',
        });
        showToast(res?.message || 'Password reset request processed.');
        return res;
      }

      logAdminAudit({
        module: 'User & Roles',
        action: 'Password Reset Requested',
        target: `${target.fullName} (${target.employeeCode})`,
        description: 'Demo password reset request logged (no credentials generated)',
        recordId: target.employeeCode,
        persistence: 'Session only',
      });
      showToast('Password reset requested (session only · email delivery not connected)');
      return { ok: true };
    },
    [adminUsers, token, logAdminAudit, showToast]
  );

  const createRole = useCallback(
    async (payload) => {
      const cleanCode = String(payload.code || '').trim().toUpperCase();
      const cleanName = String(payload.name || '').trim();
      const systemRole = ['user', 'hr', 'admin'].includes(payload.systemRole)
        ? payload.systemRole
        : 'user';

      if (!cleanCode) throw new Error('Role code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Role name must be at least 2 characters.');
      }

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await createAdminRole(
          {
            code: cleanCode,
            name: cleanName,
            systemRole,
            description: String(payload.description || '').trim(),
            status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
            permissions: payload.permissions || {},
          },
          token
        );
        const created = res?.role;
        if (!created) throw new Error('Server did not return the created role.');
        setRawRoles((prev) => [...prev, created]);
        logAdminAudit({
          module: 'User & Roles',
          action: 'Role Created',
          target: `${created.name} (${created.code})`,
          description: `Mapped to backend RBAC role "${created.systemRole}"`,
          recordId: created.code,
          persistence: 'API / Database',
        });
        showToast(`Role "${created.name}" created`);
        return created;
      }

      if (rawRoles.some((r) => String(r.code).toUpperCase() === cleanCode)) {
        throw new Error(`Role code "${cleanCode}" already exists.`);
      }
      if (rawRoles.some((r) => String(r.name).toLowerCase() === cleanName.toLowerCase())) {
        throw new Error(`Role "${cleanName}" already exists.`);
      }

      const nextId = rawRoles.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
      const created = {
        id: nextId,
        code: cleanCode,
        name: cleanName,
        systemRole,
        description: String(payload.description || '').trim(),
        status: payload.status === 'Inactive' ? 'Inactive' : 'Active',
        isSystem: false,
        createdAt: new Date().toISOString().slice(0, 10),
        permissions: payload.permissions || {},
      };
      setRawRoles((prev) => [...prev, created]);
      logAdminAudit({
        module: 'User & Roles',
        action: 'Role Created',
        target: `${created.name} (${created.code})`,
        description: `Mapped to backend RBAC role "${created.systemRole}"`,
        recordId: created.code,
        persistence: 'Session only',
      });
      showToast(`Role "${created.name}" created (session only)`);
      return created;
    },
    [rawRoles, token, logAdminAudit, showToast]
  );

  const updateRole = useCallback(
    async (roleId, payload) => {
      const existing = rawRoles.find((r) => r.id === roleId);
      if (!existing) throw new Error('Role not found.');

      const cleanCode = String(payload.code ?? existing.code).trim().toUpperCase();
      const cleanName = String(payload.name ?? existing.name).trim();
      const systemRole = ['user', 'hr', 'admin'].includes(payload.systemRole)
        ? payload.systemRole
        : existing.systemRole;

      if (!cleanCode) throw new Error('Role code is required.');
      if (!cleanName || cleanName.length < 2) {
        throw new Error('Role name must be at least 2 characters.');
      }

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminRole(
          roleId,
          {
            code: cleanCode,
            name: cleanName,
            systemRole: existing.isSystem ? existing.systemRole : systemRole,
            description: String(payload.description ?? existing.description).trim(),
            status: existing.isSystem
              ? 'Active'
              : payload.status === 'Inactive'
                ? 'Inactive'
                : 'Active',
            permissions: payload.permissions || existing.permissions,
          },
          token
        );
        const updated = res?.role;
        if (!updated) throw new Error('Server did not return the updated role.');
        setRawRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
        if (!existing.isSystem && updated.systemRole !== existing.systemRole) {
          setAdminEmployees((prev) =>
            prev.map((e) =>
              e.customRoleId === roleId ? { ...e, role: updated.systemRole } : e
            )
          );
        }
        logAdminAudit({
          module: 'User & Roles',
          action: 'Role Updated',
          target: `${updated.name} (${updated.code})`,
          description: 'Role definition and permissions saved to database',
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(`Role "${updated.name}" updated`);
        return updated;
      }

      if (
        rawRoles.some((r) => r.id !== roleId && String(r.code).toUpperCase() === cleanCode)
      ) {
        throw new Error(`Role code "${cleanCode}" is already used.`);
      }
      if (
        rawRoles.some(
          (r) => r.id !== roleId && String(r.name).toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        throw new Error(`Role "${cleanName}" already exists.`);
      }

      setRawRoles((prev) =>
        prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                code: cleanCode,
                name: cleanName,
                systemRole: r.isSystem ? r.systemRole : systemRole,
                description: String(payload.description ?? r.description).trim(),
                status: r.isSystem ? 'Active' : payload.status === 'Inactive' ? 'Inactive' : 'Active',
                permissions: payload.permissions || r.permissions,
              }
            : r
        )
      );
      logAdminAudit({
        module: 'User & Roles',
        action: 'Role Updated',
        target: `${cleanName} (${cleanCode})`,
        description: 'Role definition updated (session only)',
        recordId: cleanCode,
        persistence: 'Session only',
      });
      showToast(`Role "${cleanName}" updated (session only)`);
      return true;
    },
    [rawRoles, token, logAdminAudit, showToast]
  );

  const updateRolePermissions = useCallback(
    async (roleId, permissions) => {
      const existing = rawRoles.find((r) => r.id === roleId);
      if (!existing) throw new Error('Role not found.');

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminRolePermissions(roleId, permissions, token);
        const updated = res?.role;
        if (!updated) throw new Error('Server did not return updated role permissions.');
        setRawRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
        logAdminAudit({
          module: 'User & Roles',
          action: 'Permissions Updated',
          target: `${updated.name} (${updated.code})`,
          description: 'Updated database-enforced module permission matrix',
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(`Permissions saved for "${updated.name}"`);
        return updated;
      }

      setRawRoles((prev) =>
        prev.map((r) => (r.id === roleId ? { ...r, permissions } : r))
      );
      logAdminAudit({
        module: 'User & Roles',
        action: 'Permissions Updated',
        target: `${existing.name} (${existing.code})`,
        description: 'Updated session-only module permission matrix',
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Permissions updated for "${existing.name}" (session only)`);
      return true;
    },
    [rawRoles, token, logAdminAudit, showToast]
  );

  const toggleRoleStatus = useCallback(
    async (roleId) => {
      const existing = rawRoles.find((r) => r.id === roleId);
      if (!existing) return;
      if (existing.isSystem) {
        showToast('Core system roles cannot be deactivated.');
        return;
      }
      const nextStatus = existing.status === 'Active' ? 'Inactive' : 'Active';

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await updateAdminRoleStatus(roleId, nextStatus, token);
        const updated = res?.role;
        if (!updated) throw new Error('Server did not return updated role status.');
        setRawRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
        logAdminAudit({
          module: 'User & Roles',
          action: 'Role Updated',
          target: `${updated.name} (${updated.code})`,
          description: `Role status changed to ${updated.status}`,
          recordId: updated.code,
          persistence: 'API / Database',
        });
        showToast(`Role "${updated.name}" marked as ${updated.status}`);
        return updated;
      }

      setRawRoles((prev) =>
        prev.map((r) => (r.id === roleId ? { ...r, status: nextStatus } : r))
      );
      logAdminAudit({
        module: 'User & Roles',
        action: 'Role Updated',
        target: `${existing.name} (${existing.code})`,
        description: `Role status changed to ${nextStatus}`,
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Role "${existing.name}" marked as ${nextStatus} (session only)`);
    },
    [rawRoles, token, logAdminAudit, showToast]
  );

  const deleteRole = useCallback(
    async (roleId) => {
      const existing = rawRoles.find((r) => r.id === roleId);
      if (!existing) return false;
      if (existing.isSystem) {
        throw new Error('Core system roles cannot be deleted.');
      }

      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        await deleteAdminRole(roleId, token);
        setRawRoles((prev) => prev.filter((r) => r.id !== roleId));
        logAdminAudit({
          module: 'User & Roles',
          action: 'Role Deleted',
          target: `${existing.name} (${existing.code})`,
          description: 'Deleted unused custom role',
          recordId: existing.code,
          persistence: 'API / Database',
        });
        showToast(`Role "${existing.name}" deleted`);
        return true;
      }

      const assigned = adminUsers.filter((u) => u.customRoleId === roleId).length;
      if (assigned > 0) {
        throw new Error(
          `Cannot delete "${existing.name}" while ${assigned} user(s) are assigned.`
        );
      }
      setRawRoles((prev) => prev.filter((r) => r.id !== roleId));
      logAdminAudit({
        module: 'User & Roles',
        action: 'Role Deleted',
        target: `${existing.name} (${existing.code})`,
        description: 'Deleted unused custom role',
        recordId: existing.code,
        persistence: 'Session only',
      });
      showToast(`Role "${existing.name}" deleted (session only)`);
      return true;
    },
    [rawRoles, adminUsers, token, logAdminAudit, showToast]
  );

  const assignUserRole = useCallback(
    async (userId, roleId) => {
      const targetUser = adminUsers.find((u) => u.id === Number(userId));
      const targetRole = rawRoles.find((r) => r.id === Number(roleId));
      if (!targetUser || !targetRole) throw new Error('User or role not found.');
      if (targetRole.status !== 'Active') {
        throw new Error(`Cannot assign inactive role "${targetRole.name}".`);
      }
      return updateUserRecord(targetUser.id, {
        ...targetUser,
        customRoleId: targetRole.id,
        role: targetRole.systemRole,
      });
    },
    [adminUsers, rawRoles, updateUserRecord]
  );

  const refreshSystemSettings = useCallback(async () => {
    if (!isApiMode() || !token) return true;
    setSettingsLoading(true);
    setSettingsError('');
    try {
      const res = await fetchAdminSettings(token);
      if (res?.settings) {
        setSystemSettings({ ...INITIAL_SYSTEM_SETTINGS, ...res.settings, mandatoryAttendanceAudit: true });
      }
      if (res?.permissions) {
        setSettingsPermissions({
          view: Boolean(res.permissions.view),
          edit: Boolean(res.permissions.edit),
        });
      }
      return true;
    } catch (err) {
      const msg = err.message || 'Unable to load system settings from server';
      setSettingsError(msg);
      if (/forbidden|permission|unauthorized|denied/i.test(msg)) {
        setSettingsPermissions({ view: false, edit: false });
      }
      showToast(msg);
      return false;
    } finally {
      setSettingsLoading(false);
    }
  }, [token, showToast]);

  const saveSystemSettings = useCallback(
    async (nextSettings, changedSummary = '') => {
      // Security invariant: mandatory attendance audit logging can never be disabled.
      const sanitized = {
        ...systemSettings,
        ...nextSettings,
        currency: 'INR',
        mandatoryAttendanceAudit: true,
      };
      if (isApiMode()) {
        if (!token) throw new Error('Authentication token missing. Please sign in again.');
        const res = await saveAdminSettingsApi(sanitized, token);
        const saved = res?.settings ? { ...INITIAL_SYSTEM_SETTINGS, ...res.settings, mandatoryAttendanceAudit: true } : sanitized;
        setSystemSettings(saved);
        showToast('System settings saved to PostgreSQL');
        return saved;
      }
      setSystemSettings(sanitized);
      logAdminAudit({
        module: 'Settings',
        action: 'Saved',
        target: sanitized.organizationName || 'Organisation settings',
        description: changedSummary || 'Updated session-only system settings',
        recordId: 'SYS-CONFIG',
        persistence: 'Session only',
      });
      showToast('Settings saved for this session only');
      return sanitized;
    },
    [systemSettings, token, logAdminAudit, showToast]
  );

  const resetSystemSettings = useCallback(async () => {
    const defaults = {
      ...INITIAL_SYSTEM_SETTINGS,
      organizationName: organizationName || INITIAL_SYSTEM_SETTINGS.organizationName,
      mandatoryAttendanceAudit: true,
    };
    if (isApiMode()) {
      if (!token) throw new Error('Authentication token missing. Please sign in again.');
      const res = await resetAdminSettingsApi(token);
      const saved = res?.settings ? { ...INITIAL_SYSTEM_SETTINGS, ...res.settings, mandatoryAttendanceAudit: true } : defaults;
      setSystemSettings(saved);
      showToast('Settings reset to defaults in PostgreSQL');
      return saved;
    }
    setSystemSettings(defaults);
    logAdminAudit({
      module: 'Settings',
      action: 'Reset',
      target: defaults.organizationName || 'Organisation settings',
      description: 'Restored system settings to application defaults (session only)',
      recordId: 'SYS-CONFIG',
      persistence: 'Session only',
    });
    showToast('Settings reset to defaults (session only)');
    return defaults;
  }, [organizationName, token, logAdminAudit, showToast]);

  const announcementsPreview = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return [...announcements]
      .filter((a) => {
        if (a.status !== 'Published') return false;
        const expired = Boolean(a.isExpired ?? (a.expiryDate && a.expiryDate < todayKey));
        return !expired;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id)
      .slice(0, 3)
      .map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        tone: ANNOUNCEMENT_CATEGORY_TONES[a.category] || 'blue',
        date: a.publishDate,
        detail: a.detail,
        pinned: a.pinned,
      }));
  }, [announcements]);

  const normalizedViewLogs = useMemo(() => {
    if (Array.isArray(apiViewLogs)) return apiViewLogs;
    return viewLogs.map((log) => ({
      ...log,
      viewerRole: log.viewerRole || 'admin',
      resource: log.resource || 'Attendance History',
      sortTs: parseAuditTimestamp(log.timestamp, log.id),
      source: 'demo',
      persistence: 'Session only',
    }));
  }, [apiViewLogs, viewLogs]);

  const auditLogs = useMemo(() => {
    if (isApiMode()) {
      return Array.isArray(apiAuditLogs) ? apiAuditLogs : [];
    }
    const combined = [];
    const seen = new Set();

    function pushUnique(entry) {
      const dedupeKey = `${entry.module}|${entry.action}|${entry.actor}|${entry.target}|${entry.timestamp}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      const status = entry.status === 'failure' ? 'failure' : 'success';
      combined.push({
        ...entry,
        actorRole: entry.actorRole || entry.role || 'admin',
        status,
        severity: entry.severity || classifyDemoAuditSeverity(entry.module, entry.action, status),
      });
    }

    normalizedViewLogs.forEach((log) => {
      pushUnique({
        id: `att-${log.id}`,
        sortTs: log.sortTs || parseAuditTimestamp(log.timestamp, log.id),
        timestamp: log.timestamp || '—',
        actor: log.viewer || 'Admin',
        actorRole: log.viewerRole || 'admin',
        role: log.viewerRole || 'admin',
        module: 'Attendance',
        action: 'View History',
        target: log.target || 'Employee',
        description: `Viewed attendance history of ${log.target || 'employee'}`,
        recordId: log.id ? `VIEW-${log.id}` : '',
        persistence: log.persistence || 'Session only',
      });
    });

    leaveAuditTrail.forEach((entry) => {
      pushUnique({
        id: `leave-${entry.id}`,
        sortTs: parseAuditTimestamp(entry.timestamp, entry.id),
        timestamp: entry.timestamp || '—',
        actor: entry.actor || 'Admin',
        actorRole: entry.role || 'admin',
        role: entry.role || 'Admin',
        module: 'Leave',
        action: entry.action || 'Reviewed',
        target: entry.target || 'Leave request',
        description: entry.remark
          ? `${entry.action} leave for ${entry.target} — "${entry.remark}"`
          : `${entry.action} leave request for ${entry.target}`,
        recordId: '',
        persistence: 'Session only',
      });
    });

    financeAuditTrail.forEach((entry) => {
      const mod = classifyFinanceAuditModule(entry.action);
      pushUnique({
        id: `fin-${entry.id}`,
        sortTs: parseAuditTimestamp(entry.timestamp, entry.id),
        timestamp: entry.timestamp || '—',
        actor: entry.actor || 'Admin',
        actorRole: entry.role || 'admin',
        role: entry.role || 'Admin',
        module: mod,
        action: entry.action || 'Updated',
        target: entry.target || 'Finance record',
        description: entry.detail || entry.target || 'Finance update recorded',
        recordId: '',
        persistence: 'Session only',
      });
    });

    adminAuditTrail.forEach((entry) => {
      pushUnique({
        id: `adm-${entry.id}`,
        sortTs: entry.sortTs || parseAuditTimestamp(entry.timestamp, entry.id),
        timestamp: entry.timestamp || '—',
        actor: entry.actor || 'Admin',
        actorEmail: entry.actorEmail || null,
        actorRole: entry.actorRole || entry.role || 'admin',
        role: entry.role || 'Admin',
        module: entry.module || 'General',
        action: entry.action || 'Updated',
        target: entry.target || '—',
        description: entry.description || entry.target || 'Administrative action recorded',
        recordId: entry.recordId || '',
        status: entry.status || 'success',
        severity: entry.severity || null,
        persistence: entry.persistence || 'Session only',
      });
    });

    INITIAL_DEMO_AUDIT_LOGS.forEach((entry) => {
      pushUnique(entry);
    });

    return combined.sort((a, b) => (b.sortTs || 0) - (a.sortTs || 0));
  }, [apiAuditLogs, normalizedViewLogs, leaveAuditTrail, financeAuditTrail, adminAuditTrail]);

  const value = useMemo(
    () => ({
      user,
      token,
      organizationName,
      dataMode: isApiMode() ? 'api' : 'demo',
      loading,
      employeesLoading,
      departmentsLoading,
      designationsLoading,
      usersLoading,
      attendanceLoading,
      leavesLoading,
      financeLoading,
      viewLogsLoading,
      lastRefreshed,
      refreshDashboard,
      refreshEmployees,
      refreshDepartments,
      refreshDesignations,
      refreshUsersAndInvitations,
      refreshAttendance,
      refreshLeaves,
      refreshPayrollFinance,
      refreshViewLogs,
      metrics,
      projects,
      projectDocs,
      tasks,
      leaves,
      adminLeaves,
      leaveBalances,
      leaveAuditTrail,
      payments: adminPayments,
      payrollRows,
      payrollHistory: isApiMode() ? apiPayrollRuns || [] : INITIAL_PAYROLL_HISTORY,
      companyExpenses: isApiMode() ? apiExpenses || [] : INITIAL_COMPANY_EXPENSES,
      failedPayments: isApiMode() ? apiFailedPayments || [] : adminPayments.filter((p) => p.status === 'Failed'),
      financeAuditTrail,
      auditLogs,
      auditLogsLoading,
      auditLogsError,
      auditAvailableActions,
      auditLogPermissions,
      apiAuditPagination,
      refreshAuditLogs,
      logAdminAudit,
      employees: adminEmployees,
      adminUsers,
      roles,
      apiPermissions,
      adminInvitations,
      departments,
      designations,
      attendanceRecords,
      staff,
      invitations,
      viewLogs: normalizedViewLogs,
      financeTrend: apiDashboard?.financeTrend || INITIAL_FINANCE_MONTHLY_TREND,
      attendanceTrend: apiDashboard?.attendanceTrend || INITIAL_ATTENDANCE_MONTHLY_TREND,
      announcements,
      announcementsLoading,
      announcementsError,
      announcementCounts,
      announcementPermissions,
      announcementPagination,
      refreshAnnouncements,
      announcementsPreview,
      systemSettings,
      settingsLoading,
      settingsError,
      settingsPermissions,
      refreshSystemSettings,
      saveSystemSettings,
      resetSystemSettings,
      teamActivity: INITIAL_TEAM_ACTIVITY,
      updateLeaveStatus,
      reviewLeaveRequest,
      updateProjectMilestone: trackedMilestoneUpdate,
      attachProjectDocument,
      updatePayrollRecordStatus,
      updateAdminPaymentRecordStatus,
      recordAttendanceView,
      addEmployee,
      editEmployee,
      changeEmployeeStatus,
      removeEmployee,
      createDepartment,
      updateDepartment,
      toggleDepartmentStatus,
      deleteDepartment,
      assignEmployeeDepartment,
      createDesignation,
      updateDesignation,
      toggleDesignationStatus,
      deleteDesignation,
      assignEmployeeDesignation,
      inviteUser,
      revokeInvitation,
      updateUserRecord,
      toggleUserAccessStatus,
      revokeUserAccess,
      listUserSessions,
      revokeSingleSession,
      revokeAllSessions,
      requestPasswordReset,
      createRole,
      updateRole,
      updateRolePermissions,
      toggleRoleStatus,
      deleteRole,
      assignUserRole,
      createAnnouncement,
      updateAnnouncement,
      togglePinAnnouncement,
      setAnnouncementStatus,
      deleteAnnouncement,
    }),
    [
      user,
      token,
      organizationName,
      loading,
      employeesLoading,
      departmentsLoading,
      designationsLoading,
      usersLoading,
      attendanceLoading,
      leavesLoading,
      financeLoading,
      viewLogsLoading,
      lastRefreshed,
      refreshDashboard,
      refreshEmployees,
      refreshDepartments,
      refreshDesignations,
      refreshUsersAndInvitations,
      refreshAttendance,
      refreshLeaves,
      refreshPayrollFinance,
      refreshViewLogs,
      metrics,
      projects,
      projectDocs,
      tasks,
      leaves,
      adminLeaves,
      leaveBalances,
      leaveAuditTrail,
      adminPayments,
      payrollRows,
      financeAuditTrail,
      auditLogs,
      auditLogsLoading,
      auditLogsError,
      auditAvailableActions,
      auditLogPermissions,
      apiAuditPagination,
      refreshAuditLogs,
      logAdminAudit,
      adminEmployees,
      adminUsers,
      roles,
      apiPermissions,
      adminInvitations,
      departments,
      designations,
      attendanceRecords,
      staff,
      invitations,
      normalizedViewLogs,
      apiDashboard,
      announcements,
      announcementsLoading,
      announcementsError,
      announcementCounts,
      announcementPermissions,
      announcementPagination,
      refreshAnnouncements,
      announcementsPreview,
      systemSettings,
      settingsLoading,
      settingsError,
      settingsPermissions,
      refreshSystemSettings,
      saveSystemSettings,
      resetSystemSettings,
      updateLeaveStatus,
      reviewLeaveRequest,
      trackedMilestoneUpdate,
      attachProjectDocument,
      updatePayrollRecordStatus,
      updateAdminPaymentRecordStatus,
      recordAttendanceView,
      addEmployee,
      editEmployee,
      changeEmployeeStatus,
      removeEmployee,
      createDepartment,
      updateDepartment,
      toggleDepartmentStatus,
      deleteDepartment,
      assignEmployeeDepartment,
      createDesignation,
      updateDesignation,
      toggleDesignationStatus,
      deleteDesignation,
      assignEmployeeDesignation,
      inviteUser,
      revokeInvitation,
      updateUserRecord,
      toggleUserAccessStatus,
      revokeUserAccess,
      listUserSessions,
      revokeSingleSession,
      revokeAllSessions,
      requestPasswordReset,
      createRole,
      updateRole,
      updateRolePermissions,
      toggleRoleStatus,
      deleteRole,
      assignUserRole,
      createAnnouncement,
      updateAnnouncement,
      togglePinAnnouncement,
      setAnnouncementStatus,
      deleteAnnouncement,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdminStore() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdminStore must be used inside AdminProvider');
  }
  return ctx;
}
