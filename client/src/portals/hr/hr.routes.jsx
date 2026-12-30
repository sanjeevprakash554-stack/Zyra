import { ArrowLeftRight, BarChart3, Clock, IndianRupee, Sigma, Users } from 'lucide-react';
import { ROLES } from '../../config/roles';
import EmployeesPage from './pages/EmployeesPage';
import LifecyclePage from './pages/LifecyclePage';
import AttendanceRecordsPage from './pages/AttendanceRecordsPage';
import PayrollPage from './pages/PayrollPage';
import PaymentsPage from './pages/PaymentsPage';
import ReportsPage from './pages/ReportsPage';

export const hrNavItems = [
  {
    path: '/app/employees',
    label: 'Team & Invites',
    shortLabel: 'Team',
    icon: Users,
    roles: [ROLES.ADMIN, ROLES.HR],
  },
  {
    path: '/app/lifecycle',
    label: 'Joining & Exit',
    shortLabel: 'Exit',
    icon: ArrowLeftRight,
    roles: [ROLES.HR],
  },
  {
    path: '/app/records',
    label: 'Attendance Records',
    shortLabel: 'Records',
    icon: Clock,
    roles: [ROLES.HR, ROLES.ADMIN],
  },
  {
    path: '/app/payroll',
    label: 'Payroll',
    shortLabel: 'Payroll',
    icon: Sigma,
    roles: [ROLES.HR],
  },
  {
    path: '/app/payments',
    label: 'Payments',
    shortLabel: 'Pay',
    icon: IndianRupee,
    roles: [ROLES.HR],
  },
  {
    path: '/app/reports',
    label: 'Reports',
    shortLabel: 'Reports',
    icon: BarChart3,
    roles: [ROLES.HR, ROLES.ADMIN],
  },
];

export const hrRoutes = [
  { path: 'employees', roles: [ROLES.ADMIN, ROLES.HR], element: <EmployeesPage /> },
  { path: 'lifecycle', roles: [ROLES.HR], element: <LifecyclePage /> },
  { path: 'records', roles: [ROLES.HR, ROLES.ADMIN], element: <AttendanceRecordsPage /> },
  { path: 'payroll', roles: [ROLES.HR], element: <PayrollPage /> },
  { path: 'payments', roles: [ROLES.HR], element: <PaymentsPage /> },
  { path: 'reports', roles: [ROLES.HR, ROLES.ADMIN], element: <ReportsPage /> },
];
