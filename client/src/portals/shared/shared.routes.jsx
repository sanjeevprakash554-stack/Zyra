import { Navigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LifeBuoy,
} from 'lucide-react';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import DashboardHubPage from './DashboardHubPage';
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

export const sharedNavItems = [
  {
    path: '/app/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
  {
    path: '/app/time-leave',
    label: 'Time & Leave',
    shortLabel: 'Time',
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
    path: '/app/performance',
    label: 'Performance',
    shortLabel: 'Perf',
    icon: Award,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
  },
  {
    path: '/app/helpdesk',
    label: 'Helpdesk',
    shortLabel: 'Helpdesk',
    icon: LifeBuoy,
    roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN],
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
    label: 'Onboarding & Docs',
    shortLabel: 'Docs',
    icon: BookOpen,
    roles: [ROLES.USER],
  },
];

export const sharedRoutes = [
  { path: 'dashboard', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <DashboardHubPage /> },
  { path: 'questionnaire', roles: [ROLES.ADMIN], element: <QuestionnairePage /> },
  { path: 'time-leave', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <TimeLeaveHubPage /> },
  { path: 'tasks', roles: [ROLES.USER, ROLES.ADMIN], element: <RoleTaskBoardPage /> },
  { path: 'performance', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <PerformancePage /> },
  { path: 'helpdesk', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <HelpdeskPage /> },
  { path: 'docs', roles: [ROLES.USER], element: <ModulesDocsPage /> },

  /* Backward-compatible redirects into Time & Leave hub */
  { path: 'attendance', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <Navigate to="/app/time-leave?tab=checkin" replace /> },
  { path: 'leave', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <Navigate to="/app/time-leave?tab=leave" replace /> },
  { path: 'calendar', roles: [ROLES.USER, ROLES.HR, ROLES.ADMIN], element: <Navigate to="/app/time-leave?tab=calendar" replace /> },
];
