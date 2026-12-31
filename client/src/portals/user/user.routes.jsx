import { IndianRupee } from 'lucide-react';
import { ROLES } from '../../config/roles';
import MyPayslipPage from './pages/MyPayslipPage';

export const userNavItems = [
  {
    path: '/app/payslips',
    label: 'My Payslip',
    shortLabel: 'Payslip',
    icon: IndianRupee,
    roles: [ROLES.USER],
  },
];

export const userRoutes = [
  {
    path: 'payslips',
    roles: [ROLES.USER],
    element: <MyPayslipPage />,
  },
];
