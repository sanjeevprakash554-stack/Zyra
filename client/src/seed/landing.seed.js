import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  navLinks: [
    { label: 'Modules', href: '#modules' },
    { label: 'Portals', href: '#portals' },
    { label: 'How it works', href: '#workflow' },
    { label: 'Get started', href: '#create-org' },
  ],
  hero: {
    badge: 'Modern Organization & HR Portal',
    headline: 'Everything you need to run HR, payroll, attendance, and projects.',
    subheadline:
      'Replace scattered spreadsheets with one connected workspace for employees, HR teams, and management — built for desktop and mobile.',
    highlights: [
      '26-day automated payroll & payslip calculation',
      'Attendance check-in, leave approvals & audit view log',
      'Kanban task boards linked to project payment milestones',
    ],
    trustBadges: [
      { value: '3 Portals', label: 'User · HR · Admin' },
      { value: '26 Days', label: 'Payroll Formula' },
      { value: 'Excel / CSV', label: 'Bulk Onboarding' },
      { value: 'Web + Mobile', label: 'Responsive UI' },
    ],
  },
  moduleTabs: [
    {
      id: 'people',
      tabLabel: 'People & Onboarding',
      title: 'Deploy HR and team members in minutes',
      description:
        'Invite employees individually or upload Excel/CSV sheets in bulk, track onboarding progress, and manage joining & exit approvals in one place.',
      bullets: [
        'Admin can deploy HR & team members directly after signup',
        'Bulk invite from .xlsx, .xls, or .csv with instant validation',
        'Joining & Exit tracker for Onboarding, Active, Notice period, and Exited',
      ],
      previewTitle: 'Team & Invitations',
      previewPill: 'HR & Admin',
      previewTone: 'blue',
      previewRows: [
        { name: 'Teenu S · Engineering', meta: 'Junior Software Developer', status: 'Active', tone: 'green' },
        { name: 'Sara R · Human Resources', meta: 'HR Executive', status: 'Active', tone: 'green' },
        { name: 'New Member · Bulk CSV', meta: 'Invitation link sent', status: 'Invited', tone: 'blue' },
      ],
    },
    {
      id: 'attendance',
      tabLabel: 'Attendance & Leave',
      title: 'Real-time check-ins with full view auditing',
      description:
        'Employees clock in and out from desktop or mobile, request time off, and HR/Admin review monthly attendance with automatic view-log tracking.',
      bullets: [
        'One-tap daily check-in & check-out with progress bar',
        'Leave request workflow with HR & Admin Approve / Reject actions',
        'Every attendance history view is recorded in the View Log',
      ],
      previewTitle: 'Attendance Records',
      previewPill: 'Audited',
      previewTone: 'green',
      previewRows: [
        { name: 'Teenu S · 26 Payable Days', meta: '23 Present · 2 Paid Leave · 1 Holiday', status: 'Present', tone: 'green' },
        { name: 'Vikram K · Leave Request', meta: 'Dec 30 – Dec 31 · Personal work', status: 'Pending', tone: 'orange' },
        { name: 'View Log · Admin Audit', meta: 'Attendance history view recorded', status: 'Logged', tone: 'blue' },
      ],
    },
    {
      id: 'payroll',
      tabLabel: 'Payroll & Payments',
      title: 'Transparent 26-day payroll and payslips',
      description:
        'Compute gross salary automatically from present days, paid leaves, holidays, and half days, while tracking salary and reimbursement payouts.',
      bullets: [
        'Automatic Gross = Salary ÷ 26 × Payable Days calculation',
        'Employee My Payslip page with resignation date submission',
        'Track Paid vs Pending salaries and reimbursements in HR Payments',
      ],
      previewTitle: 'Monthly Payroll & Payments',
      previewPill: '26-Day Cycle',
      previewTone: 'orange',
      previewRows: [
        { name: 'Teenu S · 26 Payable Days', meta: 'Monthly: ₹30,000 · Gross: ₹30,000', status: 'Pending', tone: 'orange' },
        { name: 'Arun K · 24 Payable Days', meta: 'Monthly: ₹35,000 · Gross: ₹32,307.69', status: 'Paid', tone: 'green' },
        { name: 'Sara R · Reimbursement', meta: 'Due Dec 29 · ₹4,500', status: 'Pending', tone: 'orange' },
      ],
    },
    {
      id: 'projects',
      tabLabel: 'Tasks & Project Finance',
      title: 'Connect daily tasks to company finance',
      description:
        'Manage work across a 4-stage Kanban board while Admins track project payment milestones, overdue bills, and company-wide contract totals.',
      bullets: [
        '4-stage Kanban board: To Do, In Progress, Review, Completed',
        'Project Finance modal with Paid, Invoiced, Not due, and Overdue stages',
        'MD Company Finance summary across all active client projects',
      ],
      previewTitle: 'Project & Company Finance',
      previewPill: 'Admin / MD',
      previewTone: 'green',
      previewRows: [
        { name: 'Sample Project A · 30% Advance', meta: '₹1,50,000 · Service agreement', status: 'Paid', tone: 'green' },
        { name: 'Sample Project A · 40% Demo', meta: '₹2,00,000 · Bill sent, waiting', status: 'Invoiced', tone: 'blue' },
        { name: 'Sample Project B · Setup Fee', meta: '₹60,000 · Payment late', status: 'Overdue', tone: 'red' },
      ],
    },
  ],
  portals: [
    {
      id: 'user',
      title: 'Employee Portal',
      subtitle: 'Self-service for everyday work',
      badge: 'User',
      tone: 'blue',
      features: [
        'Dashboard, My Attendance & Calendar',
        'Kanban Task Board & Leave requests',
        'My Payslip & Resignation submission',
      ],
    },
    {
      id: 'hr',
      title: 'HR Portal',
      subtitle: 'People, payroll & lifecycle',
      badge: 'HR',
      tone: 'orange',
      features: [
        'Team Directory, Single & Bulk Excel Invites',
        'Joining & Exit approvals + Attendance Records',
        '26-day Payroll, Payments & Reports',
      ],
    },
    {
      id: 'admin',
      title: 'Admin / MD Portal',
      subtitle: 'Deployment, projects & governance',
      badge: 'Admin',
      tone: 'green',
      features: [
        'Deploy HR & Team Members after signup',
        'Task Board + Project Finance milestones',
        'Company Finance totals & Audit View Log',
      ],
    },
  ],
  workflowSteps: [
    {
      step: '01',
      title: 'Create your organization',
      description: 'Enter your organization name and team size right on the page.',
    },
    {
      step: '02',
      title: 'Sign up your Admin account',
      description: 'Set your name, work email, and password to unlock your workspace.',
    },
    {
      step: '03',
      title: 'Deploy HR & team members',
      description: 'Invite HR and employees individually or via Excel/CSV and start tracking.',
    },
  ],
  orgSetup: {
    title: 'Create your organization',
    subtitle: 'Set up your workspace in seconds, then complete sign up.',
    teamSizes: ['1 – 10 employees', '11 – 50 employees', '51 – 200 employees', '200+ employees'],
    industries: ['Technology', 'Services', 'Finance', 'Healthcare', 'Education', 'Other'],
    submitLabel: 'Continue to Sign up',
  },
  signup: {
    title: 'Create your account',
    subtitle: 'Complete your sign up to open your organization dashboard.',
    buttonLabel: 'Sign up & Open Dashboard',
  },
  authLabels: {
    signInPrompt: 'Already have an organization?',
    signInLabel: 'Sign in',
    signUpLabel: 'Sign up',
  },
  bottomCta: {
    headline: 'Ready to simplify HR and operations for your team?',
    subheadline: 'Create your organization now and deploy your HR and team portals in minutes.',
    primaryLabel: 'Create Organization',
    secondaryLabel: 'Sign up',
  },
  footer: {
    tagline: 'Unified HRMS, attendance, task board, payroll, and project finance portal.',
    copyright: `© 2026 ${BRAND.NAME}. All rights reserved.`,
  },
};
