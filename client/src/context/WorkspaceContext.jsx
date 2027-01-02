import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ENV } from '../config/env';
import { ENDPOINTS } from '../config/endpoints';
import { ROLES, ROLE_SHORT_LABELS } from '../config/roles';
import { INITIAL_ATTENDANCE_HISTORY, INITIAL_CALENDAR_EVENTS } from '../seed/shared.seed';
import { INITIAL_TASKS } from '../seed/user.seed';
import {
  INITIAL_DOCUMENTS,
  INITIAL_EMPLOYEES,
  INITIAL_HELPDESK,
  INITIAL_HOLIDAYS,
  INITIAL_INVITATIONS,
  INITIAL_LEAVES,
  INITIAL_ONBOARDING_TASKS,
  INITIAL_PAYMENTS,
  INITIAL_PAYSLIPS,
  INITIAL_PERFORMANCE,
  INITIAL_RECRUITMENT,
  INITIAL_STAFF,
} from '../seed/hr.seed';
import { INITIAL_PROJECTS, INITIAL_VIEW_LOGS } from '../seed/admin.seed';
import { apiRequest } from '../services/apiClient';
import { formatDateIN, formatMinutesToHours, timeNow } from '../utils/dateTime';
import {
  calculateFnfBreakdown,
  calculateGrossSalary,
  calculateNetSalary,
  calculatePayableDays,
  calculateRangeLeaveDays,
  calculateTotalDeductions,
  estimateLeaveDays,
} from '../utils/payroll';
import { todayISO } from '../utils/lifecycle';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WorkspaceContext = createContext(null);

const TASK_TO_UI = {
  ToDo: 'To Do',
  InProgress: 'In Progress',
  Review: 'Review',
  Completed: 'Completed',
};
const TASK_TO_API = {
  'To Do': 'ToDo',
  'In Progress': 'InProgress',
  Review: 'Review',
  Completed: 'Completed',
};
const MS_TO_UI = {
  NotDue: 'Not due',
  Invoiced: 'Invoiced',
  Paid: 'Paid',
  Overdue: 'Overdue',
};
const MS_TO_API = {
  'Not due': 'NotDue',
  Invoiced: 'Invoiced',
  Paid: 'Paid',
  Overdue: 'Overdue',
};

const isoDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

function mapApiUserToStaff(u) {
  return {
    id: u.id,
    employeeCode: u.employeeCode || `ZYR-${String(u.id).padStart(4, '0')}`,
    n: u.fullName,
    department: u.department,
    jobTitle: u.jobTitle,
    s: u.monthlySalary || 0,
    pf: u.pfDeduction || 0,
    tax: u.taxDeduction || 0,
    otherDed: u.otherDeduction || 0,
    p: u.presentDays || 0,
    l: u.paidLeaves || 0,
    h: u.holidays || 0,
    half: u.halfDays || 0,
    paidQuota: u.paidLeaveQuota ?? 12,
    casualQuota: u.casualLeaveQuota ?? 6,
    sickQuota: u.sickLeaveQuota ?? 6,
    j: isoDate(u.joiningDate),
    x: isoDate(u.leavingDate),
    req: isoDate(u.resignationRequestedDate),
    exitReason: u.exitReason || '',
    exitClearanceDone: Boolean(u.exitClearanceDone),
    fnfSettled: Boolean(u.fnfSettled),
    fnfAmount: u.fnfAmount ?? null,
    employmentStatus: u.employmentStatus,
  };
}

function mapApiUserToEmployee(u) {
  const statusMap = {
    active: 'Present',
    onboarding: 'Onboarding',
    notice_period: 'Notice period',
    exited: 'Exited',
  };
  return {
    id: u.id,
    employeeCode: u.employeeCode || `ZYR-${String(u.id).padStart(4, '0')}`,
    name: u.fullName,
    email: u.email,
    phone: u.phone || '',
    address: u.address || '',
    emergencyContact: u.emergencyContact || '',
    bankName: u.bankName || '',
    bankAccountNumber: u.bankAccountNumber || '',
    ifscCode: u.ifscCode || '',
    panNumber: u.panNumber || '',
    department: u.department,
    jobTitle: u.jobTitle,
    joiningDate: isoDate(u.joiningDate),
    policiesAcceptedAt: isoDate(u.policiesAcceptedAt),
    status: statusMap[u.employmentStatus] || 'Active',
  };
}

function mapApiInvite(inv) {
  const accessLabel = inv.access === 'user' ? 'employee' : inv.access;
  return {
    id: inv.id,
    email: inv.email,
    access: accessLabel,
    salary: inv.monthlySalary || 0,
    jobTitle: inv.jobTitle || '—',
    department: inv.department || '—',
    status: inv.status,
    link: `${ENV.APP_HOST}/invite?token=${inv.token}&email=${encodeURIComponent(inv.email)}&access=${accessLabel}`,
    token: inv.token,
  };
}

function mapApiAttendanceHistory(logs = []) {
  return logs.map((log) => {
    const checkIn = log.checkInAt ? timeNow(new Date(log.checkInAt)) : '—';
    const checkOut = log.checkOutAt ? timeNow(new Date(log.checkOutAt)) : '—';
    let hours = '—';
    if (typeof log.durationMinutes === 'number') {
      hours = formatMinutesToHours(log.durationMinutes);
    } else if (log.checkInAt && log.checkOutAt) {
      const mins = Math.max(0, Math.round((new Date(log.checkOutAt) - new Date(log.checkInAt)) / 60000));
      hours = `${Math.floor(mins / 60)}h ${mins % 60}m`;
    }
    return {
      id: log.id,
      date: formatDateIN(log.workDate),
      checkIn,
      checkOut,
      hours,
      status: log.status || 'Present',
    };
  });
}

function mapApiCalendar(events = []) {
  const grouped = {};
  events.forEach((ev) => {
    if (!grouped[ev.dayOfMonth]) grouped[ev.dayOfMonth] = [];
    grouped[ev.dayOfMonth].push({ id: ev.id, title: ev.title, tone: ev.category || 'blue' });
  });
  return grouped;
}

export function WorkspaceProvider({ children }) {
  const { user, role, token } = useAuth();
  const { showToast } = useToast();

  const isApi = ENV.DATA_MODE === 'api' && Boolean(token);

  const [checkedIn, setCheckedIn] = useState(false);
  const [checkinTime, setCheckinTime] = useState(null);
  const [checkoutTime, setCheckoutTime] = useState(null);
  const [todayLogs, setTodayLogs] = useState([]);
  const [attendanceHistory, setAttendanceHistory] = useState(INITIAL_ATTENDANCE_HISTORY);
  const [calendarEvents, setCalendarEvents] = useState(INITIAL_CALENDAR_EVENTS);

  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [leaves, setLeaves] = useState(INITIAL_LEAVES);
  const [holidays, setHolidays] = useState(INITIAL_HOLIDAYS);
  const [apiLeaveBalances, setApiLeaveBalances] = useState([]);
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [payslips, setPayslips] = useState(INITIAL_PAYSLIPS);
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [invitations, setInvitations] = useState(INITIAL_INVITATIONS);
  const [documents, setDocuments] = useState(INITIAL_DOCUMENTS);
  const [onboardingTasks, setOnboardingTasks] = useState(INITIAL_ONBOARDING_TASKS);
  const [helpdeskTickets, setHelpdeskTickets] = useState(INITIAL_HELPDESK);
  const [recruitment, setRecruitment] = useState(INITIAL_RECRUITMENT);
  const [performance, setPerformance] = useState(INITIAL_PERFORMANCE);
  const [viewLogs, setViewLogs] = useState(INITIAL_VIEW_LOGS);
  const [reportMetrics, setReportMetrics] = useState(null);

  const leaveBalances = useMemo(() => {
    if (isApi && apiLeaveBalances.length) return apiLeaveBalances;
    return staff.map((m) => {
      const approved = leaves.filter(
        (l) => l.status === 'Approved' && (l.name === m.n || (l.userId && l.userId === m.id))
      );
      const used = { Paid: 0, Casual: 0, Sick: 0, Unpaid: 0 };
      for (const lr of approved) {
        const key = used[lr.leaveType] !== undefined ? lr.leaveType : 'Paid';
        used[key] += lr.daysCount || estimateLeaveDays(lr.dates);
      }
      const paidQ = m.paidQuota ?? 12;
      const casualQ = m.casualQuota ?? 6;
      const sickQ = m.sickQuota ?? 6;
      return {
        userId: m.id,
        fullName: m.n,
        paid: { quota: paidQ, used: used.Paid, remaining: Math.max(0, paidQ - used.Paid) },
        casual: { quota: casualQ, used: used.Casual, remaining: Math.max(0, casualQ - used.Casual) },
        sick: { quota: sickQ, used: used.Sick, remaining: Math.max(0, sickQ - used.Sick) },
        unpaidUsed: used.Unpaid,
      };
    });
  }, [isApi, apiLeaveBalances, staff, leaves]);

  const refreshWorkspace = useCallback(async () => {
    if (!isApi) return;

    const get = (path) => apiRequest(path, { token });

    const [
      attRes,
      leavesRes,
      balRes,
      holRes,
      calRes,
      tasksRes,
      docsRes,
      onbRes,
      slipsRes,
      helpRes,
      perfRes,
    ] = await Promise.allSettled([
      get(ENDPOINTS.USER.ATTENDANCE_TODAY),
      get(ENDPOINTS.SHARED.LEAVES),
      get(ENDPOINTS.SHARED.LEAVE_BALANCES),
      get(ENDPOINTS.SHARED.HOLIDAYS),
      get(ENDPOINTS.SHARED.CALENDAR),
      get(ENDPOINTS.SHARED.TASKS),
      get(ENDPOINTS.SHARED.DOCUMENTS),
      get(ENDPOINTS.SHARED.ONBOARDING),
      get(ENDPOINTS.SHARED.PAYSLIPS),
      get(ENDPOINTS.SHARED.HELPDESK),
      get(ENDPOINTS.SHARED.PERFORMANCE),
    ]);

    if (attRes.status === 'fulfilled') {
      const { today, todayLogs: apiTodayLogs, history } = attRes.value;
      const activeCheckIn = Boolean(today?.checkInAt && !today?.checkOutAt);
      setCheckedIn(activeCheckIn);
      setCheckinTime(today?.checkInAt ? new Date(today.checkInAt) : null);
      setCheckoutTime(today?.checkOutAt ? new Date(today.checkOutAt) : null);
      setTodayLogs(apiTodayLogs || (today ? [today] : []));
      setAttendanceHistory(mapApiAttendanceHistory(history));
    }

    if (leavesRes.status === 'fulfilled') {
      setLeaves(
        leavesRes.value.leaves.map((l) => ({
          id: l.id,
          userId: l.userId,
          name: l.user?.fullName || 'Employee',
          leaveType: l.leaveType || 'Paid',
          startDate: isoDate(l.startDate),
          endDate: isoDate(l.endDate),
          daysCount: l.daysCount || 1,
          dates: l.dates,
          reason: l.reason,
          status: l.status,
          reviewedBy: l.reviewedBy || null,
        }))
      );
    }

    if (balRes.status === 'fulfilled') {
      setApiLeaveBalances(balRes.value.balances || []);
    }

    if (holRes.status === 'fulfilled') {
      setHolidays(
        (holRes.value.holidays || []).map((h) => ({
          id: h.id,
          name: h.name,
          holidayDate: isoDate(h.holidayDate),
          type: h.type || 'Public',
        }))
      );
    }

    if (calRes.status === 'fulfilled') {
      setCalendarEvents(mapApiCalendar(calRes.value.events));
    }

    if (tasksRes.status === 'fulfilled') {
      setTasks(
        tasksRes.value.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          desc: t.description || '',
          assignee: t.assignee?.fullName?.split(' ')[0] || 'Unassigned',
          due: t.dueDate || 'Not set',
          status: TASK_TO_UI[t.status] || t.status,
          tag: t.tag || 'General',
        }))
      );
    }

    if (docsRes.status === 'fulfilled') {
      setDocuments(
        (docsRes.value.documents || []).map((d) => ({
          id: d.id,
          userId: d.userId,
          employeeName: d.user?.fullName || 'Employee',
          title: d.title,
          docType: d.docType,
          fileName: d.fileName,
          fileUrl: d.fileUrl,
          verified: Boolean(d.verified),
          uploadedAt: isoDate(d.uploadedAt),
        }))
      );
    }

    if (onbRes.status === 'fulfilled') {
      setOnboardingTasks(onbRes.value.tasks || []);
    }

    if (slipsRes.status === 'fulfilled') {
      setPayslips(
        (slipsRes.value.payslips || []).map((s) => ({
          ...s,
          employeeName: s.user?.fullName || 'Employee',
          employeeCode: s.user?.employeeCode || '',
          department: s.user?.department || '',
          jobTitle: s.user?.jobTitle || '',
        }))
      );
    }

    if (helpRes.status === 'fulfilled') {
      setHelpdeskTickets(
        (helpRes.value.tickets || []).map((t) => ({
          ...t,
          employeeName: t.user?.fullName || 'Employee',
          employeeCode: t.user?.employeeCode || '',
          department: t.user?.department || '',
          createdAt: isoDate(t.createdAt),
        }))
      );
    }

    if (perfRes.status === 'fulfilled') {
      setPerformance({
        goals: (perfRes.value.goals || []).map((g) => ({
          ...g,
          employeeName: g.user?.fullName || 'Employee',
        })),
        reviews: (perfRes.value.reviews || []).map((r) => ({
          ...r,
          employeeName: r.user?.fullName || 'Employee',
          jobTitle: r.user?.jobTitle || '',
        })),
        compensationChanges: (perfRes.value.compensationChanges || []).map((c) => ({
          ...c,
          employeeName: c.user?.fullName || 'Employee',
          effectiveDate: isoDate(c.effectiveDate),
        })),
      });
    }

    if (role === ROLES.HR || role === ROLES.ADMIN) {
      const [empRes, recRes, repRes, recruitRes] = await Promise.allSettled([
        get(ENDPOINTS.HR.EMPLOYEES),
        get(ENDPOINTS.SHARED.ATTENDANCE_RECORDS),
        get(ENDPOINTS.SHARED.REPORTS),
        get(ENDPOINTS.HR.RECRUITMENT),
      ]);

      if (empRes.status === 'fulfilled') {
        const apiUsers = empRes.value.employees || [];
        const apiInvites = (empRes.value.invitations || []).map(mapApiInvite);
        const existingEmails = new Set(apiUsers.map((u) => u.email.toLowerCase()));
        const pendingAsEmployees = apiInvites
          .filter((i) => i.status === 'Pending' && !existingEmails.has(i.email.toLowerCase()))
          .map((i) => ({
            id: `inv-${i.id}`,
            employeeCode: 'Pending',
            name: i.email,
            email: i.email,
            phone: '',
            department: i.department || 'Not provided',
            jobTitle: i.jobTitle || 'Not provided',
            joiningDate: '',
            status: 'Invited',
          }));

        setEmployees([...apiUsers.map(mapApiUserToEmployee), ...pendingAsEmployees]);
        setStaff(apiUsers.map(mapApiUserToStaff));
        setInvitations(apiInvites);

        const allOnb = [];
        apiUsers.forEach((u) => {
          (u.onboardingTasks || []).forEach((t) => allOnb.push(t));
        });
        if (allOnb.length) setOnboardingTasks(allOnb);
      }

      if (recRes.status === 'fulfilled') {
        const mappedRecords = recRes.value.records.map((r) => ({
          id: r.id,
          n: r.fullName,
          p: r.presentDays,
          l: r.paidLeaves,
          h: r.holidays,
          half: r.halfDays,
          j: isoDate(r.joiningDate),
          todayMinutes: r.todayMinutes || 0,
          totalMinutes: r.totalMinutes || 0,
          avgDailyMinutes: r.avgDailyMinutes || 0,
          loggedDays: r.loggedDays || 0,
          isWorkingNow: Boolean(r.isWorkingNow),
          logs: (r.logs || []).map((log) => ({
            id: log.id,
            date: formatDateIN(log.workDate),
            checkIn: log.checkInAt ? timeNow(new Date(log.checkInAt)) : '—',
            checkOut: log.checkOutAt ? timeNow(new Date(log.checkOutAt)) : 'Working',
            hours: formatMinutesToHours(log.durationMinutes),
            status: log.status || 'Present',
          })),
        }));
        setAttendanceRecords(mappedRecords);

        if (empRes.status !== 'fulfilled') {
          setStaff(
            mappedRecords.map((r) => ({
              ...r,
              s: 0,
              x: '',
              req: '',
            }))
          );
        }
      }

      if (repRes.status === 'fulfilled') {
        setReportMetrics(repRes.value);
      }

      if (recruitRes.status === 'fulfilled') {
        setRecruitment({
          openings: recruitRes.value.openings || [],
          candidates: (recruitRes.value.candidates || []).map((c) => ({
            ...c,
            openingTitle: c.opening?.title || '',
          })),
          interviews: (recruitRes.value.interviews || []).map((i) => ({
            ...i,
            candidateName: i.candidate?.fullName || '',
            scheduledAt: i.scheduledAt ? new Date(i.scheduledAt).toISOString().slice(0, 16) : '',
          })),
          offers: (recruitRes.value.offers || []).map((o) => ({
            ...o,
            candidateName: o.candidate?.fullName || '',
            candidateEmail: o.candidate?.email || '',
            joiningDate: isoDate(o.joiningDate),
          })),
        });
      }
    }

    if (role === ROLES.HR) {
      const payRes = await apiRequest(ENDPOINTS.HR.PAYMENTS, { token }).catch(() => null);
      if (payRes?.payments) {
        setPayments(
          payRes.payments.map((p) => ({
            id: p.id,
            userId: p.userId,
            name: p.user?.fullName || 'Employee',
            type: p.type,
            amount: p.amount,
            due: p.dueDate,
            status: p.status,
          }))
        );
      }
    }

    if (role === ROLES.ADMIN) {
      const [projRes, logRes] = await Promise.allSettled([
        get(ENDPOINTS.ADMIN.PROJECTS),
        get(ENDPOINTS.ADMIN.VIEW_LOGS),
      ]);

      if (projRes.status === 'fulfilled') {
        setProjects(
          projRes.value.projects.map((p) => ({
            id: p.id,
            n: p.name,
            doc: p.documentType,
            t: (p.tasks || []).map((t) => t.id),
            m: (p.milestones || []).map((m) => ({
              id: m.id,
              title: m.title,
              amount: m.amount,
              status: MS_TO_UI[m.status] || m.status,
            })),
          }))
        );
      }

      if (logRes.status === 'fulfilled') {
        setViewLogs(
          logRes.value.logs.map((log) => ({
            id: log.id,
            viewer: log.viewerRole,
            target: log.targetUser?.fullName || 'Employee',
            timestamp: new Date(log.viewedAt).toLocaleString('en-IN'),
          }))
        );
      }
    }

    if (role === ROLES.USER) {
      const slipRes = await apiRequest(ENDPOINTS.USER.PAYSLIP, { token }).catch(() => null);
      if (slipRes) {
        setStaff([
          {
            id: slipRes.id || 0,
            employeeCode: slipRes.employeeCode || '',
            n: slipRes.employee,
            department: slipRes.department || '',
            jobTitle: slipRes.jobTitle || '',
            s: slipRes.monthlySalary,
            pf: slipRes.pfDeduction || 0,
            tax: slipRes.taxDeduction || 0,
            otherDed: slipRes.otherDeduction || 0,
            p: slipRes.presentDays ?? slipRes.payableDays ?? 0,
            l: slipRes.paidLeaves ?? 0,
            h: slipRes.holidays ?? 0,
            half: slipRes.halfDays ?? 0,
            j: isoDate(slipRes.joiningDate),
            x: isoDate(slipRes.leavingDate),
            req: isoDate(slipRes.resignationRequestedDate),
            exitReason: slipRes.exitReason || '',
            exitClearanceDone: Boolean(slipRes.exitClearanceDone),
            fnfSettled: Boolean(slipRes.fnfSettled),
            fnfAmount: slipRes.fnfAmount ?? null,
            employmentStatus: slipRes.employmentStatus,
          },
        ]);
      }
    }
  }, [isApi, role, token]);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  async function toggleAttendance() {
    if (isApi) {
      try {
        const res = await apiRequest(ENDPOINTS.USER.ATTENDANCE_TOGGLE, {
          method: 'POST',
          token,
        });
        setCheckedIn(res.checkedIn);
        setCheckinTime(res.log?.checkInAt ? new Date(res.log.checkInAt) : null);
        setCheckoutTime(res.log?.checkOutAt ? new Date(res.log.checkOutAt) : null);
        showToast(res.checkedIn ? `Checked in at ${timeNow()}` : `Checked out at ${timeNow()}`);
        refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (!checkedIn) {
      const now = new Date();
      const firstCheckInToday = todayLogs.length === 0;
      setCheckedIn(true);
      setCheckinTime(now);
      setCheckoutTime(null);
      setTodayLogs((prev) => [...prev, { id: Date.now(), checkInAt: now.toISOString(), checkOutAt: null }]);
      if (firstCheckInToday) {
        const activeName = user?.fullName || (role === ROLES.HR ? 'Sara R' : 'Teenu S');
        setStaff((prev) =>
          prev.map((m) => (m.n === activeName ? { ...m, p: (m.p || 0) + 1 } : m))
        );
      }
      showToast(`Checked in at ${timeNow(now)}`);
    } else {
      const now = new Date();
      setCheckedIn(false);
      setCheckoutTime(now);
      setTodayLogs((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i--) {
          if (!next[i].checkOutAt) {
            next[i] = { ...next[i], checkOutAt: now.toISOString() };
            break;
          }
        }
        return next;
      });
      showToast(`Checked out at ${timeNow(now)}`);
    }
  }

  async function createTask(taskInput) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.TASKS, {
          method: 'POST',
          token,
          body: {
            title: taskInput.title,
            description: taskInput.desc || '',
            dueDate: taskInput.due || 'Not set',
            status: TASK_TO_API[taskInput.status] || 'ToDo',
            tag: taskInput.tag || 'General',
          },
        });
        showToast('Task created');
        refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setTasks((prev) => [
      {
        id: Date.now(),
        title: taskInput.title,
        desc: taskInput.desc || '',
        assignee: taskInput.assignee || 'Teenu',
        status: taskInput.status || 'To Do',
        due: taskInput.due || 'Not set',
        tag: taskInput.tag || 'General',
      },
      ...prev,
    ]);
    showToast('Task created');
  }

  async function moveTask(taskId, newStatus) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.TASK_STATUS(taskId), {
          method: 'PATCH',
          token,
          body: { status: TASK_TO_API[newStatus] || 'ToDo' },
        });
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
        showToast(`Task moved to ${newStatus}`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
    showToast(`Task moved to ${newStatus}`);
  }

  async function submitLeave(leaveInput) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.LEAVES, {
          method: 'POST',
          token,
          body: {
            leaveType: leaveInput.leaveType || 'Paid',
            startDate: leaveInput.startDate || undefined,
            endDate: leaveInput.endDate || undefined,
            dates: leaveInput.dates,
            reason: leaveInput.reason || '—',
          },
        });
        showToast('Leave request submitted');
        refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const holidayIso = holidays.map((h) => h.holidayDate);
    const daysCount = leaveInput.startDate
      ? calculateRangeLeaveDays(leaveInput.startDate, leaveInput.endDate || leaveInput.startDate, holidayIso)
      : estimateLeaveDays(leaveInput.dates);
    const formattedDates =
      leaveInput.dates ||
      (leaveInput.startDate === (leaveInput.endDate || leaveInput.startDate)
        ? leaveInput.startDate
        : `${leaveInput.startDate} – ${leaveInput.endDate}`);
    const applicantName = user?.fullName || leaveInput.name || 'Teenu S';

    setLeaves((prev) => [
      {
        id: Date.now(),
        userId: user?.id,
        name: applicantName,
        leaveType: leaveInput.leaveType || 'Paid',
        startDate: leaveInput.startDate || '',
        endDate: leaveInput.endDate || leaveInput.startDate || '',
        daysCount,
        dates: formattedDates,
        reason: leaveInput.reason || '—',
        status: 'Pending',
        reviewedBy: null,
      },
      ...prev,
    ]);
    showToast('Leave request submitted');
  }

  async function updateLeaveStatus(leaveId, status) {
    if (role !== ROLES.HR && role !== ROLES.ADMIN) {
      showToast('Only HR or Manager can review leave requests');
      return;
    }

    const reviewerRoleLabel = role === ROLES.HR ? 'HR' : 'Manager';
    const reviewerName = user?.fullName || reviewerRoleLabel;
    const reviewedBy = status === 'Pending' ? null : `${reviewerName} (${reviewerRoleLabel})`;

    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.LEAVE_ACTION(leaveId), {
          method: 'PATCH',
          token,
          body: { status },
        });
        setLeaves((prev) =>
          prev.map((l) => (l.id === leaveId ? { ...l, status, reviewedBy } : l))
        );
        showToast(`Leave ${status.toLowerCase()}`);
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const targetLeave = leaves.find((l) => l.id === leaveId);
    if (
      targetLeave &&
      targetLeave.status !== 'Approved' &&
      status === 'Approved' &&
      targetLeave.leaveType !== 'Unpaid'
    ) {
      const days = targetLeave.daysCount || estimateLeaveDays(targetLeave.dates);
      setStaff((prev) =>
        prev.map((m) => (m.n === targetLeave.name ? { ...m, l: (m.l || 0) + days } : m))
      );
    }
    setLeaves((prev) =>
      prev.map((l) => (l.id === leaveId ? { ...l, status, reviewedBy } : l))
    );
    showToast(`Leave ${status.toLowerCase()}`);
  }

  async function addHoliday(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.HOLIDAYS, {
          method: 'POST',
          token,
          body: input,
        });
        showToast('Holiday added');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setHolidays((prev) => [
      ...prev,
      { id: Date.now(), name: input.name, holidayDate: input.holidayDate, type: input.type || 'Public' },
    ]);
    showToast('Holiday added');
  }

  async function deleteHoliday(id) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.DELETE_HOLIDAY(id), { method: 'DELETE', token });
        showToast('Holiday removed');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setHolidays((prev) => prev.filter((h) => h.id !== id));
    showToast('Holiday removed');
  }

  async function updateEmployeeRecord(employeeId, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.UPDATE_EMPLOYEE(employeeId), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Employee record updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setEmployees((prev) =>
      prev.map((e) => (e.id === employeeId ? { ...e, ...payload, name: payload.fullName || e.name } : e))
    );
    setStaff((prev) =>
      prev.map((m) =>
        m.id === employeeId
          ? {
              ...m,
              n: payload.fullName || m.n,
              employeeCode: payload.employeeCode || m.employeeCode,
              department: payload.department || m.department,
              jobTitle: payload.jobTitle || m.jobTitle,
              s: payload.monthlySalary !== undefined ? Number(payload.monthlySalary) : m.s,
            }
          : m
      )
    );
    showToast('Employee record updated');
  }

  async function uploadDocument(docInput) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.DOCUMENTS, {
          method: 'POST',
          token,
          body: docInput,
        });
        showToast('Document uploaded');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const targetEmp = employees.find((e) => e.id === docInput.userId);
    setDocuments((prev) => [
      {
        id: Date.now(),
        userId: docInput.userId || 1,
        employeeName: targetEmp?.name || user?.fullName || 'Employee',
        title: docInput.title,
        docType: docInput.docType || 'ID Proof',
        fileName: docInput.fileName || 'document.pdf',
        fileUrl: docInput.fileUrl || '',
        verified: role === ROLES.HR,
        uploadedAt: todayISO(),
      },
      ...prev,
    ]);
    showToast('Document uploaded');
  }

  async function verifyDocument(docId, verified) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.DOCUMENT(docId), {
          method: 'PATCH',
          token,
          body: { verified },
        });
        showToast(verified ? 'Document verified' : 'Verification removed');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, verified } : d)));
    showToast(verified ? 'Document verified' : 'Verification removed');
  }

  async function deleteDocument(docId) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.DOCUMENT(docId), { method: 'DELETE', token });
        showToast('Document removed');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    showToast('Document removed');
  }

  async function toggleOnboardingTask(taskId, completed) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.ONBOARDING_TASK(taskId), {
          method: 'PATCH',
          token,
          body: { completed },
        });
        showToast('Onboarding checklist updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setOnboardingTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed } : t))
    );
    showToast('Onboarding checklist updated');
  }

  async function acceptPolicies() {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.ACCEPT_POLICIES, { method: 'POST', token });
        showToast('Company rules acknowledged');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const today = todayISO();
    const myId = user?.id || 1;
    setEmployees((prev) =>
      prev.map((e) => (e.id === myId ? { ...e, policiesAcceptedAt: today } : e))
    );
    setOnboardingTasks((prev) =>
      prev.map((t) => (t.userId === myId && t.category === 'Rules' ? { ...t, completed: true } : t))
    );
    showToast('Company rules acknowledged');
  }

  async function saveBankDetails(targetUserId, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.BANK_DETAILS, {
          method: 'POST',
          token,
          body: { userId: targetUserId, ...payload },
        });
        showToast('Bank & PAN details saved');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const uid = targetUserId || user?.id || 1;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === uid
          ? {
              ...e,
              bankName: payload.bankName?.trim() || '',
              bankAccountNumber: payload.bankAccountNumber?.trim() || '',
              ifscCode: payload.ifscCode?.trim().toUpperCase() || '',
              panNumber: payload.panNumber?.trim().toUpperCase() || '',
            }
          : e
      )
    );
    setOnboardingTasks((prev) =>
      prev.map((t) =>
        t.userId === uid && t.title.toLowerCase().includes('bank')
          ? { ...t, completed: true }
          : t
      )
    );
    showToast('Bank & PAN details saved');
  }

  async function createInvitationRecord(email, access, salary = 0, meta = {}) {
    if (isApi) {
      const res = await apiRequest(ENDPOINTS.HR.INVITATIONS, {
        method: 'POST',
        token,
        body: {
          email,
          access: access === 'employee' ? 'user' : access,
          monthlySalary: Number(salary) || 0,
          jobTitle: meta.jobTitle || '',
          department: meta.department || '',
        },
      });
      await refreshWorkspace();
      return { ...mapApiInvite(res.invitation), link: res.link };
    }

    const demoToken = 'WT-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    const link = `${ENV.APP_HOST}/invite?token=${demoToken}&email=${encodeURIComponent(email)}&access=${access}`;
    const entry = {
      id: Date.now() + Math.random(),
      email,
      access,
      salary: Number(salary) || 0,
      jobTitle: meta.jobTitle || '—',
      department: meta.department || '—',
      status: 'Pending',
      link,
      token: demoToken,
    };
    setInvitations((prev) => [entry, ...prev]);
    setEmployees((prev) => [
      ...prev,
      {
        id: `inv-${entry.id}`,
        employeeCode: 'Pending',
        name: email,
        email,
        phone: '',
        department: meta.department || 'Not provided',
        jobTitle: meta.jobTitle || 'Not provided',
        joiningDate: '',
        status: 'Invited',
      },
    ]);
    return entry;
  }

  async function bulkCreateInvitations(file) {
    if (isApi) {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest(ENDPOINTS.HR.BULK_INVITE, {
        method: 'POST',
        token,
        body: formData,
        isFormData: true,
      });
      await refreshWorkspace();
      return res.created.map((item) => ({
        ...mapApiInvite(item.invitation),
        link: item.link,
      }));
    }
    return [];
  }

  async function completeDemoOnboarding(inviteId) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.ONBOARD_INVITE(inviteId), {
          method: 'POST',
          token,
        });
        showToast('Onboarded with Employee ID & checklist');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const target = invitations.find((i) => i.id === inviteId);
    if (!target) return;

    const newId = Date.now();
    const nextNum = employees.length + 1;
    const code = `ZYR-${String(nextNum).padStart(4, '0')}`;
    const today = todayISO();

    setInvitations((prev) => prev.map((i) => (i.id === inviteId ? { ...i, status: 'Completed' } : i)));
    setStaff((prev) => [
      ...prev,
      {
        id: newId,
        employeeCode: code,
        n: target.email,
        department: target.department || 'General',
        jobTitle: target.jobTitle || 'Employee',
        s: target.salary || 0,
        pf: 0,
        tax: 0,
        otherDed: 0,
        p: 0,
        l: 0,
        h: 0,
        half: 0,
        paidQuota: 12,
        casualQuota: 6,
        sickQuota: 6,
        j: today,
        x: '',
        req: '',
        exitReason: '',
        exitClearanceDone: false,
        fnfSettled: false,
        fnfAmount: null,
      },
    ]);
    setEmployees((prev) =>
      prev.map((e) =>
        e.name === target.email
          ? { ...e, id: newId, employeeCode: code, joiningDate: today, status: 'Active' }
          : e
      )
    );
    setOnboardingTasks((prev) => [
      ...prev,
      { id: newId + 1, userId: newId, title: 'Upload government ID proof & resume', category: 'Documents', completed: false },
      { id: newId + 2, userId: newId, title: `Generate official Employee ID (${code})`, category: 'Identity', completed: true },
      { id: newId + 3, userId: newId, title: 'Read & acknowledge company rules and policies', category: 'Rules', completed: false },
    ]);
    showToast(`Onboarded (${code}). Checklist created`);
  }

  async function submitResignation(lastDay, reason = '') {
    if (!lastDay || lastDay < todayISO()) {
      showToast('Choose a valid last working day');
      return false;
    }
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.USER.RESIGN, {
          method: 'POST',
          token,
          body: { lastWorkingDay: lastDay, reason },
        });
        showToast('Resignation sent to HR');
        refreshWorkspace();
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    }

    setStaff((prev) =>
      prev.map((m, idx) => (idx === 0 ? { ...m, req: lastDay, exitReason: reason } : m))
    );
    showToast('Resignation sent to HR');
    return true;
  }

  async function updateExitClearance(userId, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.LIFECYCLE_CLEARANCE(userId), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Exit clearance updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setStaff((prev) => prev.map((m) => (m.id === userId ? { ...m, ...payload } : m)));
    showToast('Exit clearance updated');
  }

  async function settleFnf(userId, payload = {}) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.LIFECYCLE_FNF(userId), {
          method: 'POST',
          token,
          body: payload,
        });
        showToast('Final settlement recorded');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const target = staff.find((m) => m.id === userId);
    if (!target) return;
    const fnf = calculateFnfBreakdown(target);
    const amount = payload.amount !== undefined ? Number(payload.amount) : fnf.netSettlement;
    setStaff((prev) =>
      prev.map((m) =>
        m.id === userId ? { ...m, fnfSettled: true, fnfAmount: amount, exitClearanceDone: true } : m
      )
    );
    setPayments((prev) => [
      {
        id: Date.now(),
        userId,
        name: target.n,
        type: 'Salary',
        amount,
        due: todayISO(),
        status: payload.markPaid ? 'Paid' : 'Pending',
      },
      ...prev,
    ]);
    showToast('Final settlement recorded');
  }

  async function approveExit(memberId) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.APPROVE_EXIT(memberId), {
          method: 'POST',
          token,
        });
        showToast('Exit approved & relieving letter unlocked');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setStaff((prev) => prev.map((m) => (m.id === memberId ? { ...m, x: m.req, req: '' } : m)));
    showToast('Exit approved & relieving letter unlocked');
  }

  async function updatePayrollMember(memberId, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.UPDATE_PAYROLL(memberId), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Payroll record updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setStaff((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? {
              ...m,
              s: payload.monthlySalary !== undefined ? Number(payload.monthlySalary) : m.s,
              p: payload.presentDays !== undefined ? Number(payload.presentDays) : m.p,
              l: payload.paidLeaves !== undefined ? Number(payload.paidLeaves) : m.l,
              h: payload.holidays !== undefined ? Number(payload.holidays) : m.h,
              half: payload.halfDays !== undefined ? Number(payload.halfDays) : m.half,
              pf: payload.pfDeduction !== undefined ? Number(payload.pfDeduction) : m.pf,
              tax: payload.taxDeduction !== undefined ? Number(payload.taxDeduction) : m.tax,
              otherDed: payload.otherDeduction !== undefined ? Number(payload.otherDeduction) : m.otherDed,
            }
          : m
      )
    );
    showToast('Payroll record updated');
  }

  async function generateMonthlyPayslips({ month = 12, year = 2026 } = {}) {
    if (isApi) {
      try {
        const res = await apiRequest(ENDPOINTS.HR.GENERATE_PAYSLIPS, {
          method: 'POST',
          token,
          body: { month, year },
        });
        showToast(`Generated ${res.count} payslips`);
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const generated = staff.map((m) => ({
      id: Date.now() + m.id,
      userId: m.id,
      employeeName: m.n,
      employeeCode: m.employeeCode || `ZYR-${String(m.id).padStart(4, '0')}`,
      department: m.department || 'General',
      jobTitle: m.jobTitle || 'Employee',
      month,
      year,
      monthLabel,
      presentDays: m.p,
      paidLeaves: m.l,
      holidays: m.h,
      halfDays: m.half,
      payableDays: calculatePayableDays(m),
      monthlySalary: m.s,
      grossSalary: calculateGrossSalary(m),
      pfDeduction: m.pf || 0,
      taxDeduction: m.tax || 0,
      otherDeduction: m.otherDed || 0,
      totalDeductions: calculateTotalDeductions(m),
      netSalary: calculateNetSalary(m),
      status: 'Published',
    }));

    setPayslips((prev) => [
      ...generated,
      ...prev.filter((p) => !(p.month === month && p.year === year)),
    ]);
    showToast(`Generated ${generated.length} payslips for ${monthLabel}`);
  }

  async function addPayment(paymentInput) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.PAYMENTS, {
          method: 'POST',
          token,
          body: {
            userId: paymentInput.userId,
            type: paymentInput.type,
            amount: paymentInput.amount,
            dueDate: paymentInput.due,
            status: paymentInput.status,
          },
        });
        showToast('Payment record added');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setPayments((prev) => [{ id: Date.now(), ...paymentInput }, ...prev]);
    showToast('Payment record added');
  }

  async function markPaymentPaid(paymentId) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.MARK_PAID(paymentId), {
          method: 'PATCH',
          token,
        });
        setPayments((prev) =>
          prev.map((p) => (p.id === paymentId ? { ...p, status: 'Paid' } : p))
        );
        showToast('Payment marked as paid');
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setPayments((prev) => prev.map((p) => (p.id === paymentId ? { ...p, status: 'Paid' } : p)));
    showToast('Payment marked as paid');
  }

  async function createHelpdeskTicket(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.HELPDESK, {
          method: 'POST',
          token,
          body: input,
        });
        showToast('Ticket submitted');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setHelpdeskTickets((prev) => [
      {
        id: Date.now(),
        userId: user?.id || 1,
        employeeName: user?.fullName || 'Teenu S',
        employeeCode: 'ZYR-0001',
        department: user?.department || 'Engineering',
        ...input,
        status: 'Open',
        hrResponse: '',
        createdAt: todayISO(),
      },
      ...prev,
    ]);
    showToast('Ticket submitted');
  }

  async function updateHelpdeskTicket(ticketId, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.HELPDESK_ITEM(ticketId), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Ticket updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setHelpdeskTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, ...payload } : t))
    );
    showToast('Ticket updated');
  }

  /* Recruitment Actions */
  async function createOpening(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_OPENINGS, { method: 'POST', token, body: input });
        showToast('Job opening posted');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setRecruitment((prev) => ({
      ...prev,
      openings: [{ id: Date.now(), status: 'Open', ...input }, ...prev.openings],
    }));
    showToast('Job opening posted');
  }

  async function updateOpeningStatus(id, status) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_OPENING(id), {
          method: 'PATCH',
          token,
          body: { status },
        });
        showToast('Opening updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setRecruitment((prev) => ({
      ...prev,
      openings: prev.openings.map((o) => (o.id === id ? { ...o, status } : o)),
    }));
    showToast('Opening updated');
  }

  async function addCandidate(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_CANDIDATES, { method: 'POST', token, body: input });
        showToast('Candidate added');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const op = recruitment.openings.find((o) => o.id === Number(input.openingId));
    setRecruitment((prev) => ({
      ...prev,
      candidates: [
        {
          id: Date.now(),
          ...input,
          openingId: Number(input.openingId),
          openingTitle: op?.title || '',
          stage: 'Applied',
        },
        ...prev.candidates,
      ],
    }));
    showToast('Candidate added');
  }

  async function updateCandidateStage(id, stage) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_CANDIDATE(id), {
          method: 'PATCH',
          token,
          body: { stage },
        });
        showToast(`Stage updated to ${stage}`);
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setRecruitment((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) => (c.id === id ? { ...c, stage } : c)),
    }));
    showToast(`Stage updated to ${stage}`);
  }

  async function scheduleInterview(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_INTERVIEWS, { method: 'POST', token, body: input });
        showToast('Interview scheduled');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const cand = recruitment.candidates.find((c) => c.id === Number(input.candidateId));
    setRecruitment((prev) => ({
      ...prev,
      interviews: [
        {
          id: Date.now(),
          ...input,
          candidateId: Number(input.candidateId),
          candidateName: cand?.fullName || 'Candidate',
          status: 'Scheduled',
          feedback: '',
        },
        ...prev.interviews,
      ],
      candidates: prev.candidates.map((c) =>
        c.id === Number(input.candidateId) ? { ...c, stage: 'Interview' } : c
      ),
    }));
    showToast('Interview scheduled');
  }

  async function updateInterview(id, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_INTERVIEW(id), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Interview updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setRecruitment((prev) => ({
      ...prev,
      interviews: prev.interviews.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    }));
    showToast('Interview updated');
  }

  async function createOfferLetter(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.RECRUITMENT_OFFERS, { method: 'POST', token, body: input });
        showToast('Offer letter issued');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const cand = recruitment.candidates.find((c) => c.id === Number(input.candidateId));
    setRecruitment((prev) => ({
      ...prev,
      offers: [
        {
          id: Date.now(),
          ...input,
          candidateId: Number(input.candidateId),
          candidateName: cand?.fullName || 'Candidate',
          candidateEmail: cand?.email || '',
          status: 'Issued',
        },
        ...prev.offers,
      ],
      candidates: prev.candidates.map((c) =>
        c.id === Number(input.candidateId) ? { ...c, stage: 'Offered' } : c
      ),
    }));
    showToast('Offer letter issued');
  }

  /* Performance Actions */
  async function createGoal(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.PERFORMANCE_GOALS, { method: 'POST', token, body: input });
        showToast('Goal created');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const emp = employees.find((e) => e.id === Number(input.userId));
    setPerformance((prev) => ({
      ...prev,
      goals: [
        {
          id: Date.now(),
          userId: Number(input.userId) || user?.id || 1,
          employeeName: emp?.name || user?.fullName || 'Teenu S',
          title: input.title,
          description: input.description || '',
          targetDate: input.targetDate || '',
          progress: 0,
          status: 'In Progress',
        },
        ...prev.goals,
      ],
    }));
    showToast('Goal created');
  }

  async function updateGoal(id, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.PERFORMANCE_GOAL(id), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Goal updated');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setPerformance((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              ...payload,
              status: payload.progress === 100 ? 'Completed' : payload.status || g.status,
            }
          : g
      ),
    }));
    showToast('Goal updated');
  }

  async function createReview(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.PERFORMANCE_REVIEWS, {
          method: 'POST',
          token,
          body: input,
        });
        showToast('Review started');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const emp = employees.find((e) => e.id === Number(input.userId));
    const isSelf = role === ROLES.USER || !input.userId || Number(input.userId) === user?.id;
    const selfRating = isSelf ? Number(input.selfRating) || 0 : 0;
    const reviewerRating = !isSelf ? Number(input.reviewerRating) || 0 : 0;
    const status =
      reviewerRating > 0
        ? 'Completed'
        : selfRating > 0
          ? 'Self-Review Submitted'
          : 'Pending Self-Review';

    setPerformance((prev) => ({
      ...prev,
      reviews: [
        {
          id: Date.now(),
          userId: Number(input.userId) || user?.id || 1,
          employeeName: emp?.name || user?.fullName || 'Teenu S',
          jobTitle: emp?.jobTitle || 'Employee',
          cycle: input.cycle || 'Jul – Dec 2026',
          selfRating,
          selfNotes: isSelf ? input.selfNotes || '' : '',
          reviewerRating,
          reviewerNotes: !isSelf ? input.reviewerNotes || '' : '',
          status,
        },
        ...prev.reviews,
      ],
    }));
    showToast(
      reviewerRating > 0
        ? 'HR evaluation saved'
        : isSelf
          ? 'Self-review submitted'
          : 'Review cycle started for employee'
    );
  }

  async function updateReview(id, payload) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.PERFORMANCE_REVIEW(id), {
          method: 'PATCH',
          token,
          body: payload,
        });
        showToast('Review saved');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    setPerformance((prev) => ({
      ...prev,
      reviews: prev.reviews.map((r) => (r.id === id ? { ...r, ...payload } : r)),
    }));
    showToast('Review saved');
  }

  async function recordCompensationChange(input) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.COMPENSATION, { method: 'POST', token, body: input });
        showToast('Increment / promotion applied');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const targetId = Number(input.userId);
    const member = staff.find((s) => s.id === targetId);
    const oldTitle = member?.jobTitle || 'Employee';
    const oldSalary = member?.s || 0;
    const newTitle = input.newTitle?.trim() || oldTitle;
    const newSalary = input.newSalary !== undefined ? Number(input.newSalary) : oldSalary;

    setPerformance((prev) => ({
      ...prev,
      compensationChanges: [
        {
          id: Date.now(),
          userId: targetId,
          employeeName: member?.n || 'Employee',
          changeType: input.changeType || 'Increment',
          oldTitle,
          newTitle,
          oldSalary,
          newSalary,
          effectiveDate: input.effectiveDate || todayISO(),
          reason: input.reason || '',
        },
        ...prev.compensationChanges,
      ],
    }));
    setStaff((prev) =>
      prev.map((m) => (m.id === targetId ? { ...m, jobTitle: newTitle, s: newSalary } : m))
    );
    setEmployees((prev) =>
      prev.map((e) => (e.id === targetId ? { ...e, jobTitle: newTitle } : e))
    );
    showToast('Increment / promotion applied');
  }

  async function updateProjectMilestone(projectId, milestoneId, newStatus) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.ADMIN.MILESTONE(milestoneId), {
          method: 'PATCH',
          token,
          body: { status: MS_TO_API[newStatus] || newStatus },
        });
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  m: p.m.map((m) => (m.id === milestoneId ? { ...m, status: newStatus } : m)),
                }
              : p
          )
        );
        showToast('Milestone updated');
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              m: p.m.map((m) => (m.id === milestoneId ? { ...m, status: newStatus } : m)),
            }
          : p
      )
    );
    showToast('Milestone updated');
  }

  async function recordAttendanceView(member) {
    if (isApi && member?.id) {
      apiRequest(ENDPOINTS.SHARED.LOG_RECORD_VIEW(member.id), {
        method: 'POST',
        token,
      }).catch(() => {});
    }

    const viewerLabel = ROLE_SHORT_LABELS[role] || 'Admin';
    setViewLogs((prev) => [
      {
        id: Date.now(),
        viewer: viewerLabel,
        target: member.n,
        timestamp: new Date().toLocaleString('en-IN'),
      },
      ...prev,
    ]);
  }

  async function addCalendarEvent({ title, dayOfMonth, category = 'blue' }) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.CALENDAR, {
          method: 'POST',
          token,
          body: { title, dayOfMonth: Number(dayOfMonth), month: 12, year: 2026, category },
        });
        showToast('Calendar event added');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setCalendarEvents((prev) => {
      const day = Number(dayOfMonth);
      const list = prev[day] || [];
      return {
        ...prev,
        [day]: [...list, { id: Date.now(), title, tone: category }],
      };
    });
    showToast('Calendar event added');
  }

  return (
    <WorkspaceContext.Provider
      value={{
        checkedIn,
        checkedOutToday: Boolean(checkinTime && checkoutTime),
        checkinTime,
        checkoutTime,
        todayLogs,
        toggleAttendance,
        attendanceHistory,
        calendarEvents,
        addCalendarEvent,
        tasks,
        createTask,
        moveTask,
        projects,
        updateProjectMilestone,
        leaves,
        leaveBalances,
        submitLeave,
        updateLeaveStatus,
        holidays,
        addHoliday,
        deleteHoliday,
        payments,
        addPayment,
        markPaymentPaid,
        payslips,
        generateMonthlyPayslips,
        employees,
        updateEmployeeRecord,
        documents,
        uploadDocument,
        verifyDocument,
        deleteDocument,
        onboardingTasks,
        toggleOnboardingTask,
        acceptPolicies,
        saveBankDetails,
        staff,
        attendanceRecords,
        submitResignation,
        updateExitClearance,
        settleFnf,
        approveExit,
        updatePayrollMember,
        invitations,
        createInvitationRecord,
        bulkCreateInvitations,
        completeDemoOnboarding,
        helpdeskTickets,
        createHelpdeskTicket,
        updateHelpdeskTicket,
        recruitment,
        createOpening,
        updateOpeningStatus,
        addCandidate,
        updateCandidateStage,
        scheduleInterview,
        updateInterview,
        createOfferLetter,
        performance,
        createGoal,
        updateGoal,
        createReview,
        updateReview,
        recordCompensationChange,
        viewLogs,
        recordAttendanceView,
        reportMetrics,
        refreshWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
