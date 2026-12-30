import { createContext, useContext, useState } from 'react';
import { ENV } from '../config/env';
import { ROLE_SHORT_LABELS } from '../config/roles';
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
import { timeNow } from '../utils/dateTime';
import { todayISO } from '../utils/lifecycle';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { role } = useAuth();
  const { showToast } = useToast();

  const [checkedIn, setCheckedIn] = useState(false);
  const [checkinTime, setCheckinTime] = useState(null);
  const [attendanceHistory] = useState(INITIAL_ATTENDANCE_HISTORY);
  const [calendarEvents] = useState(INITIAL_CALENDAR_EVENTS);

  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [leaves, setLeaves] = useState(INITIAL_LEAVES);
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [invitations, setInvitations] = useState(INITIAL_INVITATIONS);
  const [viewLogs, setViewLogs] = useState(INITIAL_VIEW_LOGS);

  function toggleAttendance() {
    if (!checkedIn) {
      const now = new Date();
      setCheckedIn(true);
      setCheckinTime(now);
      showToast(`Checked in at ${timeNow(now)}`);
    } else {
      setCheckedIn(false);
      showToast(`Checked out at ${timeNow()}`);
    }
  }

  function createTask(taskInput) {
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

  function moveTask(taskId, newStatus) {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
    showToast(`Task moved to ${newStatus}`);
  }

  function submitLeave(leaveInput) {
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

  function updateLeaveStatus(leaveId, status) {
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
    showToast(`Leave ${status.toLowerCase()}`);
  }

  function createInvitationRecord(email, access, salary = 0) {
    const token = 'WT-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    const link = `${ENV.APP_HOST}/invite?token=${token}&email=${encodeURIComponent(email)}&access=${access}`;
    const entry = {
      id: Date.now() + Math.random(),
      email,
      access,
      salary: Number(salary) || 0,
      jobTitle: '—',
      department: '—',
      status: 'Pending',
      link,
      token,
    };
    setInvitations((prev) => [entry, ...prev]);
    setEmployees((prev) => [
      ...prev,
      { name: email, department: 'Not provided', jobTitle: 'Not provided', status: 'Invited' },
    ]);
    return entry;
  }

  function completeDemoOnboarding(inviteId) {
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

  function submitResignation(lastDay) {
    if (!lastDay || lastDay < todayISO()) {
      showToast('Choose a valid last working day');
      return false;
    }
    setStaff((prev) => prev.map((m, idx) => (idx === 0 ? { ...m, req: lastDay } : m)));
    showToast('Resignation sent to HR');
    return true;
  }

  function approveExit(memberId) {
    setStaff((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, x: m.req, req: '' } : m))
    );
    showToast('Leaving date added automatically');
  }

  function addPayment(paymentInput) {
    setPayments((prev) => [
      {
        id: Date.now(),
        ...paymentInput,
      },
      ...prev,
    ]);
    showToast('Payment record added');
  }

  function markPaymentPaid(paymentId) {
    setPayments((prev) => prev.map((p) => (p.id === paymentId ? { ...p, status: 'Paid' } : p)));
    showToast('Demo payment marked as paid');
  }

  function updateProjectMilestone(projectId, milestoneId, newStatus) {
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

  function recordAttendanceView(member) {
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

  return (
    <WorkspaceContext.Provider
      value={{
        checkedIn,
        checkinTime,
        toggleAttendance,
        attendanceHistory,
        calendarEvents,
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
        submitResignation,
        approveExit,
        invitations,
        createInvitationRecord,
        completeDemoOnboarding,
        viewLogs,
        recordAttendanceView,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
