import { CircleDot, Eye } from 'lucide-react';
import { ROLES } from '../../config/roles';
import CompanyFinancePage from './pages/CompanyFinancePage';
import ViewLogPage from './pages/ViewLogPage';

export const adminNavItems = [
  {
    path: '/app/company',
    label: 'Company Finance',
    shortLabel: 'Finance',
    icon: CircleDot,
    roles: [ROLES.ADMIN],
  },
  {
    path: '/app/audit',
    label: 'View Log',
    shortLabel: 'Log',
    icon: Eye,
    roles: [ROLES.ADMIN],
  },
];

export const adminRoutes = [
  { path: 'company', roles: [ROLES.ADMIN], element: <CompanyFinancePage /> },
  { path: 'audit', roles: [ROLES.ADMIN], element: <ViewLogPage /> },
];
