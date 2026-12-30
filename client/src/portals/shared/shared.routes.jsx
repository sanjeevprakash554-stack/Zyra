import { BookOpen, Calendar, CheckSquare, Clock, FileCheck, LayoutDashboard } from 'lucide-react';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import DashboardPage from './DashboardPage';
import AttendancePage from './AttendancePage';
import CalendarPage from './CalendarPage';
import LeaveRequestsPage from './LeaveRequestsPage';
import ModulesDocsPage from './ModulesDocsPage';
import UserTasksPage from '../user/pages/UserTasksPage';
import AdminTaskBoardPage from '../admin/pages/AdminTaskBoardPage';

function RoleTaskBoardPage() {
  const { role } = useAuth();
  return role === ROLES.ADMIN ? <AdminTaskBoardPage /> : <UserTasksPage />;
}

export const sharedNavItems = [
  {
    path: '/app/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
  {
    path: '/app/attendance',
    label: 'My Attendance',
    shortLabel: 'Check-in',
    icon: Clock,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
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
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
  {
    path: '/app/leave',
    label: 'Leave',
    shortLabel: 'Leave',
    icon: FileCheck,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
];

export const sharedEndNavItems = [
  {
    path: '/app/docs',
    label: 'Modules & Documents',
    shortLabel: 'Docs',
    icon: BookOpen,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
];

export const sharedRoutes = [
  { path: 'dashboard', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <DashboardPage /> },
  { path: 'attendance', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <AttendancePage /> },
  { path: 'tasks', roles: [ROLES.USER, ROLES.ADMIN], element: <RoleTaskBoardPage /> },
  { path: 'calendar', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <CalendarPage /> },
  { path: 'leave', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <LeaveRequestsPage /> },
  { path: 'docs', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <ModulesDocsPage /> },
];
