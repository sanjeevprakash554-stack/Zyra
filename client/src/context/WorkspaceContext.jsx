import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ENV } from '../config/env';
import { ENDPOINTS } from '../config/endpoints';
import { ROLES, ROLE_SHORT_LABELS } from '../config/roles';
import { INITIAL_ATTENDANCE_HISTORY, INITIAL_CALENDAR_EVENTS } from '../seed/shared.seed';
import { INITIAL_TASKS } from '../seed/user.seed';
import {
  INITIAL_EMPLOYEES,
  INITIAL_INVITATIONS,
  INITIAL_LEAVES,
  INITIAL_PAYMENTS,
  INITIAL_STAFF,
} from '../seed/hr.seed';
import { INITIAL_PROJECTS, INITIAL_VIEW_LOGS } from '../seed/admin.seed';
import { apiRequest } from '../services/apiClient';
import { formatDateIN, formatMinutesToHours, timeNow } from '../utils/dateTime';
import { estimateLeaveDays } from '../utils/payroll';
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
    n: u.fullName,
    s: u.monthlySalary || 0,
    p: u.presentDays || 0,
    l: u.paidLeaves || 0,
    h: u.holidays || 0,
    half: u.halfDays || 0,
    j: isoDate(u.joiningDate),
    x: isoDate(u.leavingDate),
    req: isoDate(u.resignationRequestedDate),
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
    name: u.fullName,
    email: u.email,
    department: u.department,
    jobTitle: u.jobTitle,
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
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [invitations, setInvitations] = useState(INITIAL_INVITATIONS);
  const [viewLogs, setViewLogs] = useState(INITIAL_VIEW_LOGS);
  const [reportMetrics, setReportMetrics] = useState(null);

  const refreshWorkspace = useCallback(async () => {
    if (!isApi) return;

    const get = (path) => apiRequest(path, { token });

    const [attRes, leavesRes, calRes, tasksRes] = await Promise.allSettled([
      get(ENDPOINTS.USER.ATTENDANCE_TODAY),
      get(ENDPOINTS.SHARED.LEAVES),
      get(ENDPOINTS.SHARED.CALENDAR),
      get(ENDPOINTS.SHARED.TASKS),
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
          name: l.user?.fullName || 'Employee',
          dates: l.dates,
          reason: l.reason,
          status: l.status,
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

    if (role === ROLES.HR || role === ROLES.ADMIN) {
      const [empRes, recRes, repRes] = await Promise.allSettled([
        get(ENDPOINTS.HR.EMPLOYEES),
        get(ENDPOINTS.SHARED.ATTENDANCE_RECORDS),
        get(ENDPOINTS.SHARED.REPORTS),
      ]);

      if (empRes.status === 'fulfilled') {
        const apiUsers = empRes.value.employees || [];
        const apiInvites = (empRes.value.invitations || []).map(mapApiInvite);
        const existingEmails = new Set(apiUsers.map((u) => u.email.toLowerCase()));
        const pendingAsEmployees = apiInvites
          .filter((i) => i.status === 'Pending' && !existingEmails.has(i.email.toLowerCase()))
          .map((i) => ({
            id: `inv-${i.id}`,
            name: i.email,
            department: 'Not provided',
            jobTitle: 'Not provided',
            status: 'Invited',
          }));

        setEmployees([...apiUsers.map(mapApiUserToEmployee), ...pendingAsEmployees]);
        setStaff(apiUsers.map(mapApiUserToStaff));
        setInvitations(apiInvites);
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
            id: 0,
            n: slipRes.employee,
            s: slipRes.monthlySalary,
            p: slipRes.presentDays ?? slipRes.payableDays ?? 0,
            l: slipRes.paidLeaves ?? 0,
            h: slipRes.holidays ?? 0,
            half: slipRes.halfDays ?? 0,
            j: '',
            x: '',
            req: isoDate(slipRes.resignationRequestedDate),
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
        showToast(
          res.checkedIn ? `Checked in at ${timeNow()}` : `Checked out at ${timeNow()}`
        );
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
        const matchedEmp = employees.find((e) => e.name === leaveInput.name);
        await apiRequest(ENDPOINTS.SHARED.LEAVES, {
          method: 'POST',
          token,
          body: {
            userId: typeof matchedEmp?.id === 'number' ? matchedEmp.id : undefined,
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

    setLeaves((prev) => [
      {
        id: Date.now(),
        name: leaveInput.name,
        dates: leaveInput.dates,
        reason: leaveInput.reason || '—',
        status: 'Pending',
      },
      ...prev,
    ]);
    showToast('Leave request submitted');
  }

  async function updateLeaveStatus(leaveId, status) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.SHARED.LEAVE_ACTION(leaveId), {
          method: 'PATCH',
          token,
          body: { status },
        });
        setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
        showToast(`Leave ${status.toLowerCase()}`);
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const targetLeave = leaves.find((l) => l.id === leaveId);
    if (targetLeave && targetLeave.status !== 'Approved' && status === 'Approved') {
      const days = estimateLeaveDays(targetLeave.dates);
      setStaff((prev) =>
        prev.map((m) => (m.n === targetLeave.name ? { ...m, l: (m.l || 0) + days } : m))
      );
    }
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
    showToast(`Leave ${status.toLowerCase()}`);
  }

  async function createInvitationRecord(email, access, salary = 0) {
    if (isApi) {
      const res = await apiRequest(ENDPOINTS.HR.INVITATIONS, {
        method: 'POST',
        token,
        body: {
          email,
          access: access === 'employee' ? 'user' : access,
          monthlySalary: Number(salary) || 0,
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
      jobTitle: '—',
      department: '—',
      status: 'Pending',
      link,
      token: demoToken,
    };
    setInvitations((prev) => [entry, ...prev]);
    setEmployees((prev) => [
      ...prev,
      { id: `inv-${entry.id}`, name: email, department: 'Not provided', jobTitle: 'Not provided', status: 'Invited' },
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
        showToast('Onboarded. Joining date added automatically');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const target = invitations.find((i) => i.id === inviteId);
    if (!target) return;

    setInvitations((prev) => prev.map((i) => (i.id === inviteId ? { ...i, status: 'Completed' } : i)));
    setStaff((prev) => [
      ...prev,
      {
        id: Date.now(),
        n: target.email,
        s: target.salary || 0,
        p: 0,
        l: 0,
        h: 0,
        half: 0,
        j: todayISO(),
        x: '',
        req: '',
      },
    ]);
    setEmployees((prev) => prev.map((e) => (e.name === target.email ? { ...e, status: 'Active' } : e)));
    showToast('Onboarded. Joining date added automatically');
  }

  async function submitResignation(lastDay) {
    if (!lastDay || lastDay < todayISO()) {
      showToast('Choose a valid last working day');
      return false;
    }
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.USER.RESIGN, {
          method: 'POST',
          token,
          body: { lastWorkingDay: lastDay },
        });
        showToast('Resignation sent to HR');
        refreshWorkspace();
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    }

    setStaff((prev) => prev.map((m, idx) => (idx === 0 ? { ...m, req: lastDay } : m)));
    showToast('Resignation sent to HR');
    return true;
  }

  async function approveExit(memberId) {
    if (isApi) {
      try {
        await apiRequest(ENDPOINTS.HR.APPROVE_EXIT(memberId), {
          method: 'POST',
          token,
        });
        showToast('Leaving date added automatically');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    setStaff((prev) => prev.map((m) => (m.id === memberId ? { ...m, x: m.req, req: '' } : m)));
    showToast('Leaving date added automatically');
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
            }
          : m
      )
    );
    showToast('Payroll record updated');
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
        submitLeave,
        updateLeaveStatus,
        payments,
        addPayment,
        markPaymentPaid,
        employees,
        staff,
        attendanceRecords,
        submitResignation,
        approveExit,
        updatePayrollMember,
        invitations,
        createInvitationRecord,
        bulkCreateInvitations,
        completeDemoOnboarding,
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
