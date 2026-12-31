import {
  Award,
  BarChart3,
  Building2,
  CircleDot,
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

export const adminNavItems = [
  {
    path: '/app/admin/overview',
    label: 'Admin Overview',
    shortLabel: 'Overview',
    icon: ShieldCheck,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/employees',
    label: 'Employees',
    shortLabel: 'Employees',
    icon: Users,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/departments',
    label: 'Departments',
    shortLabel: 'Depts',
    icon: Building2,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/designations',
    label: 'Designations',
    shortLabel: 'Titles',
    icon: Award,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/users',
    label: 'Users & Roles',
    shortLabel: 'Users',
    icon: UserCog,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/attendance',
    label: 'Attendance',
    shortLabel: 'Attendance',
    icon: Clock,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/leaves',
    label: 'Leave Monitoring',
    shortLabel: 'Leaves',
    icon: FileCheck,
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
    path: '/app/audit',
    label: 'Audit Logs',
    shortLabel: 'Audit',
    icon: Eye,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/admin/settings',
    label: 'System Settings',
    shortLabel: 'Settings',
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
    path: 'admin/employees',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminEmployeesPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/departments',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <DepartmentsPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/designations',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <DesignationsPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/users',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminUsersPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/attendance',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminAttendancePage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/leaves',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <AdminLeavePage />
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
    path: 'audit',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <ViewLogPage />
      </AdminShellWrapper>
    ),
  },
  {
    path: 'admin/settings',
    roles: [ROLES.ADMIN],
    element: (
      <AdminShellWrapper>
        <SystemSettingsPage />
      </AdminShellWrapper>
    ),
  },
];
