import { Navigate } from 'react-router-dom';
import { Sigma, Users } from 'lucide-react';
import { ROLES } from '../../config/roles';
import PeopleHubPage from './pages/PeopleHubPage';
import PayrollHubPage from './pages/PayrollHubPage';

export const hrNavItems = [
  {
    path: '/app/people',
    label: 'People',
    shortLabel: 'People',
    icon: Users,
    roles: [ROLES.HR],
  },
  {
    path: '/app/payroll',
    label: 'Payroll',
    shortLabel: 'Payroll',
    icon: Sigma,
    roles: [ROLES.HR],
  },
];

export const hrRoutes = [
  { path: 'people', roles: [ROLES.HR], element: <PeopleHubPage /> },
  { path: 'payroll', roles: [ROLES.HR], element: <PayrollHubPage /> },

  /* Backward-compatible redirects into HR 6-module tabbed hubs */
  { path: 'employees', roles: [ROLES.HR], element: <Navigate to="/app/people?tab=directory" replace /> },
  { path: 'recruitment', roles: [ROLES.HR], element: <Navigate to="/app/people?tab=recruitment" replace /> },
  { path: 'lifecycle', roles: [ROLES.HR], element: <Navigate to="/app/people?tab=exit" replace /> },
  { path: 'records', roles: [ROLES.HR], element: <Navigate to="/app/time-leave?tab=records" replace /> },
  { path: 'payments', roles: [ROLES.HR], element: <Navigate to="/app/payroll?tab=payments" replace /> },
  { path: 'reports', roles: [ROLES.HR], element: <Navigate to="/app/dashboard?tab=reports" replace /> },
];
