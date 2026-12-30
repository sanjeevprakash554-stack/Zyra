export const ENDPOINTS = {
  HEALTH: '/api/health',
  AUTH: {
    LOGIN: '/api/auth/login',
    ME: '/api/auth/me',
    COMPLETE_INVITE: '/api/auth/invite/complete',
  },
  USER: {
    ATTENDANCE_TODAY: '/api/user/attendance/today',
    ATTENDANCE_TOGGLE: '/api/user/attendance/toggle',
    PAYSLIP: '/api/user/payslip',
    RESIGN: '/api/user/resign',
  },
  HR: {
    EMPLOYEES: '/api/hr/employees',
    INVITATIONS: '/api/hr/invitations',
    BULK_INVITE: '/api/hr/invitations/bulk',
    APPROVE_EXIT: (id) => `/api/hr/lifecycle/${id}/approve-exit`,
    PAYROLL: '/api/hr/payroll',
    PAYMENTS: '/api/hr/payments',
    MARK_PAID: (id) => `/api/hr/payments/${id}/mark-paid`,
  },
  ADMIN: {
    PROJECTS: '/api/admin/projects',
    MILESTONE: (id) => `/api/admin/milestones/${id}`,
    COMPANY_FINANCE: '/api/admin/company-finance',
    VIEW_LOGS: '/api/admin/view-logs',
  },
  SHARED: {
    TASKS: '/api/shared/tasks',
    TASK_STATUS: (id) => `/api/shared/tasks/${id}/status`,
    LEAVES: '/api/shared/leaves',
    LEAVE_ACTION: (id) => `/api/shared/leaves/${id}`,
    CALENDAR: '/api/shared/calendar',
    ATTENDANCE_RECORDS: '/api/shared/attendance-records',
    LOG_RECORD_VIEW: (id) => `/api/shared/attendance-records/${id}/view`,
    REPORTS: '/api/shared/reports',
  },
};
