import { ROLES } from '../config/roles';
import { BRAND } from '../config/brand';

export const DEMO_ACCOUNTS = {
  [ROLES.USER]: {
    id: 1,
    fullName: 'Teenu S',
    firstName: 'Teenu',
    email: `teenu@${BRAND.DEMO_DOMAIN}`,
    role: ROLES.USER,
    department: 'Engineering',
    jobTitle: 'Junior Software Developer',
  },
  [ROLES.HR]: {
    id: 3,
    fullName: 'Sara R',
    firstName: 'Sara',
    email: `hr@${BRAND.DEMO_DOMAIN}`,
    role: ROLES.HR,
    department: 'Human Resources',
    jobTitle: 'HR Executive',
  },
  [ROLES.ADMIN]: {
    id: 5,
    fullName: 'Priya M',
    firstName: 'Admin',
    email: `admin@${BRAND.DEMO_DOMAIN}`,
    role: ROLES.ADMIN,
    department: 'Management',
    jobTitle: 'Managing Director',
  },
};

export const INITIAL_ATTENDANCE_HISTORY = [
  { date: 'Yesterday', checkIn: '09:18 AM', checkOut: '06:12 PM', hours: '8h 54m', status: 'Present' },
  { date: 'Dec 26', checkIn: '09:32 AM', checkOut: '06:04 PM', hours: '8h 32m', status: 'Present' },
  { date: 'Dec 25', checkIn: '—', checkOut: '—', hours: '—', status: 'Holiday' },
];

export const INITIAL_CALENDAR_EVENTS = {
  29: [{ title: 'Vendor follow-up', tone: 'green' }],
  30: [{ title: 'HRMS review', tone: 'blue' }],
  31: [{ title: 'Payroll due', tone: 'orange' }],
};

export const INITIAL_UPCOMING_ITEMS = [
  { title: 'HRMS attendance review', time: 'Today · 3:00 PM', tag: 'Meeting', tone: 'blue' },
  { title: 'Submit weekly update', time: 'Tomorrow · 5:00 PM', tag: 'Due', tone: 'orange' },
  { title: 'Vendor follow-up', time: 'Friday · 11:00 AM', tag: 'Task', tone: 'green' },
];

export const MODULES_DOCS_SEED = {
  [ROLES.USER]: [
    ['Attendance', 'Attendance policy', 'Timings and half-day rules'],
    ['Leave', 'Leave policy, holiday list', 'Leave types and holidays'],
    ['Task Board', 'Project brief', 'Tasks and deadlines'],
    ['My Payslip', 'Offer letter', 'Monthly salary'],
  ],
  [ROLES.HR]: [
    ['Employees', 'Resume, ID proof, certificates', 'Personal and job details'],
    ['Joining & Exit', 'Offer letter, resignation letter', 'Date of joining and leaving'],
    ['Attendance Records', 'Attendance policy', 'Present, absent and half days'],
    ['Leave', 'Leave policy, holiday list', 'Balances and approvals'],
    ['Payroll & Payments', 'Offer letter, attendance sheet, payslip', 'Salary and payable days'],
  ],
  [ROLES.ADMIN]: [
    ['Task Board', 'Scope of work', 'Tasks and progress'],
    ['Task Board → Project finance', 'Agreement, terms of service, invoices', 'Value, milestones, due payments'],
    ['Company Finance', 'Invoices, expense bills', 'Received and pending money'],
    ['Leave & Attendance', 'Team leave requests', 'Approvals and team presence'],
    ['View Log', 'System record', 'Who viewed which history'],
  ],
};
