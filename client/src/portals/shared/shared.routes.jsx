import { Navigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  Clock,
  FileCheck,
  LayoutDashboard,
  LifeBuoy,
} from 'lucide-react';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import DashboardPage from './DashboardPage';
import DashboardHubPage from './DashboardHubPage';
import AttendancePage from './AttendancePage';
import CalendarPage from './CalendarPage';
import LeaveRequestsPage from './LeaveRequestsPage';
import TimeLeaveHubPage from './TimeLeaveHubPage';
import ModulesDocsPage from './ModulesDocsPage';
import HelpdeskPage from './HelpdeskPage';
import PerformancePage from './PerformancePage';
import QuestionnairePage from './QuestionnairePage';
import UserTasksPage from '../user/pages/UserTasksPage';
import AdminTaskBoardPage from '../admin/pages/AdminTaskBoardPage';

function RoleTaskBoardPage() {
  const { role } = useAuth();
  return role === ROLES.ADMIN ? <AdminTaskBoardPage /> : <UserTasksPage />;
}

function RoleDashboardPage() {
  const { role } = useAuth();
  if (role === ROLES.ADMIN) return <Navigate to="/app/admin/overview" replace />;
  if (role === ROLES.HR) return <DashboardHubPage />;
  return <DashboardPage />;
}

function RoleAttendancePage() {
  const { role } = useAuth();
  return role === ROLES.HR ? <Navigate to="/app/time-leave?tab=checkin" replace /> : <AttendancePage />;
}

function RoleCalendarPage() {
  const { role } = useAuth();
  return role === ROLES.HR ? <Navigate to="/app/time-leave?tab=calendar" replace /> : <CalendarPage />;
}

function RoleLeavePage() {
  const { role } = useAuth();
  return role === ROLES.HR ? <Navigate to="/app/time-leave?tab=leave" replace /> : <LeaveRequestsPage />;
}

export const sharedNavItems = [
  {
    path: '/app/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    roles: [ROLES.USER, ROLES.HR],
  },
  {
    path: '/app/attendance',
    label: 'My Attendance',
    shortLabel: 'Check-in',
    icon: Clock,
    roles: [ROLES.USER],
  },
  {
    path: '/app/tasks',
    label: 'Task Board',
    shortLabel: 'Tasks',
    icon: CheckSquare,
    roles: [ROLES.USER, ROLES.ADMIN],
  },
  {
    path: '/app/calendar',
    label: 'Calendar',
    shortLabel: 'Calendar',
    icon: Calendar,
    roles: [ROLES.USER],
  },
  {
    path: '/app/leave',
    label: 'Leave',
    shortLabel: 'Leave',
    icon: FileCheck,
    roles: [ROLES.USER],
  },
  {
    path: '/app/time-leave',
    label: 'Time & Leave',
    shortLabel: 'Time',
    icon: Clock,
    roles: [ROLES.HR],
  },
  {
    path: '/app/performance',
    label: 'Performance',
    shortLabel: 'Perf',
    icon: Award,
    roles: [ROLES.USER, ROLES.HR],
  },
  {
    path: '/app/helpdesk',
    label: 'Helpdesk',
    shortLabel: 'Helpdesk',
    icon: LifeBuoy,
    roles: [ROLES.HR],
  },
];

export const sharedEndNavItems = [
  {
    path: '/app/questionnaire',
    label: 'Org Setup',
    shortLabel: 'Setup',
    icon: ClipboardList,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/docs',
    label: 'Modules & Documents',
    shortLabel: 'Docs',
    icon: BookOpen,
    roles: [ROLES.USER],
  },
];

export const sharedRoutes = [
  { path: 'dashboard', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <RoleDashboardPage /> },
  { path: 'questionnaire', roles: [ROLES.ADMIN], element: <QuestionnairePage /> },
  { path: 'attendance', roles: [ROLES.USER, ROLES.HR], element: <RoleAttendancePage /> },
  { path: 'tasks', roles: [ROLES.USER, ROLES.ADMIN], element: <RoleTaskBoardPage /> },
  { path: 'calendar', roles: [ROLES.USER, ROLES.HR], element: <RoleCalendarPage /> },
  { path: 'leave', roles: [ROLES.USER, ROLES.HR], element: <RoleLeavePage /> },
  { path: 'time-leave', roles: [ROLES.HR], element: <TimeLeaveHubPage /> },
  { path: 'performance', roles: [ROLES.USER, ROLES.HR], element: <PerformancePage /> },
  { path: 'helpdesk', roles: [ROLES.HR], element: <HelpdeskPage /> },
  { path: 'docs', roles: [ROLES.USER], element: <ModulesDocsPage /> },
];
