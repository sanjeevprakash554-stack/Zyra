import { Navigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Building2,
  CircleDot,
  ClipboardList,
  Clock,
  Eye,
  FileCheck,
  Megaphone,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { ROLES } from '../../config/roles';
import AdminShellWrapper from './components/AdminShellWrapper';
import AdminTabHub from './components/AdminTabHub';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminEmployeesPage from './pages/AdminEmployeesPage';
import DepartmentsPage from './pages/DepartmentsPage';
import DesignationsPage from './pages/DesignationsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminAttendancePage from './pages/AdminAttendancePage';
import AdminLeavePage from './pages/AdminLeavePage';
import AdminReportsPage from './pages/AdminReportsPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import SystemSettingsPage from './pages/SystemSettingsPage';
import CompanyFinancePage from './pages/CompanyFinancePage';
import ViewLogPage from './pages/ViewLogPage';
import QuestionnairePage from '../shared/QuestionnairePage';

const peopleOrgTabs = [
  { key: 'employees', label: 'Employees', icon: Users, render: () => <AdminEmployeesPage /> },
  { key: 'departments', label: 'Departments', icon: Building2, render: () => <DepartmentsPage /> },
  { key: 'designations', label: 'Designations', icon: Award, render: () => <DesignationsPage /> },
];

const timeLeaveTabs = [
  { key: 'attendance', label: 'Attendance', icon: Clock, render: () => <AdminAttendancePage /> },
  { key: 'leaves', label: 'Leave Monitoring', icon: FileCheck, render: () => <AdminLeavePage /> },
];

const administrationTabs = [
  { key: 'users', label: 'Users & Roles', icon: UserCog, render: () => <AdminUsersPage /> },
  { key: 'org-setup', label: 'Org Setup', icon: ClipboardList, render: () => <QuestionnairePage /> },
  { key: 'audit', label: 'Audit Logs', icon: Eye, render: () => <ViewLogPage /> },
  { key: 'settings', label: 'System Settings', icon: Settings, render: () => <SystemSettingsPage /> },
];

export const adminNavItems = [
  {
    path: '/app/admin/overview',
    label: 'Admin Overview',
    shortLabel: 'Overview',
    icon: ShieldCheck,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/people',
    label: 'People & Org',
    shortLabel: 'People',
    icon: Users,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/time-leave',
    label: 'Time & Leave',
    shortLabel: 'Time',
    icon: Clock,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/company',
    label: 'Company Finance',
    shortLabel: 'Finance',
    icon: CircleDot,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/reports',
    label: 'Reports & Analytics',
    shortLabel: 'Reports',
    icon: BarChart3,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/announcements',
    label: 'Announcements',
    shortLabel: 'Notices',
    icon: Megaphone,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/administration',
    label: 'Administration',
    shortLabel: 'Admin',
    icon: Settings,
    roles: [ROLES.ADMIN],
  },
];

export const adminRoutes = [
  {
    path: 'admin/overview',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminDashboardPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/people',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminTabHub key="people-org" tabs={peopleOrgTabs} defaultTab="employees" />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/time-leave',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminTabHub key="time-leave" tabs={timeLeaveTabs} defaultTab="attendance" />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'company',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <CompanyFinancePage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/reports',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminReportsPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/announcements',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AnnouncementsPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/administration',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminTabHub key="administration" tabs={administrationTabs} defaultTab="users" />
      </AdminShellWrapper>
    ),
  },

  /* Backward-compatible redirects into grouped Admin HR-style hubs */
  {
    path: 'admin/employees',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/people?tab=employees" replace />,
  },
  {
    path: 'admin/departments',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/people?tab=departments" replace />,
  },
  {
    path: 'admin/designations',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/people?tab=designations" replace />,
  },
  {
    path: 'admin/attendance',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/time-leave?tab=attendance" replace />,
  },
  {
    path: 'admin/leaves',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/time-leave?tab=leaves" replace />,
  },
  {
    path: 'admin/users',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/administration?tab=users" replace />,
  },
  {
    path: 'audit',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/administration?tab=audit" replace />,
  },
  {
    path: 'admin/settings',
    roles: [ROLES.ADMIN],
    element: <Navigate to="/app/admin/administration?tab=settings" replace />,
  },
];
