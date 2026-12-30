import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  navLinks: [
    { label: 'Features', href: '#features' },
    { label: 'Portals', href: '#portals' },
    { label: 'How it works', href: '#workflow' },
    { label: 'Create Organization', href: '#create-org' },
  ],
  hero: {
    badge: `${BRAND.NAME} · Organization & HR Management`,
    headline: 'Run your entire organization, HR, and team operations in one place.',
    subheadline:
      'From daily attendance and Kanban task boards to 26-day payroll, onboarding, and project finance — built for desktop and mobile teams.',
    primaryCta: 'Create Organization',
    secondaryCta: 'Explore Portals',
    metrics: [
      { label: 'Portals', value: '3 Roles' },
      { label: 'Payroll Basis', value: '26 Days' },
      { label: 'Experience', value: 'Web + Mobile' },
    ],
    previewItems: [
      { title: 'Employee Portal', detail: 'Check-in/out, Tasks, Leave & Payslip', pill: 'User', tone: 'blue' },
      { title: 'HR Portal', detail: 'Team Invites, Joining & Exit, Payroll', pill: 'HR', tone: 'orange' },
      { title: 'Admin / MD Portal', detail: 'Project Finance, Company Totals & View Log', pill: 'Admin', tone: 'green' },
    ],
  },
  features: [
    {
      title: 'Attendance & Leave Tracking',
      description: 'Daily check-in/out, team attendance summaries, leave approvals, and monthly calendars.',
    },
    {
      title: '26-Day Payroll & Payslips',
      description: 'Automatic payable-day and gross salary calculations with salary & reimbursement tracking.',
    },
    {
      title: 'Tasks & Project Finance',
      description: '4-stage Kanban boards linked to client project milestones, invoices, and overdue alerts.',
    },
    {
      title: 'Lifecycle & View Audit Log',
      description: 'Bulk Excel/CSV onboarding, resignation exit approvals, and full attendance-view auditing.',
    },
  ],
  portals: [
    {
      id: 'user',
      title: 'Employee Portal',
      subtitle: 'Built for everyday productivity',
      badge: 'User',
      tone: 'blue',
      features: [
        'Daily check-in / check-out & personal history',
        'Kanban Task Board & personal deadlines',
        'Leave requests, monthly payslip & resignation submit',
      ],
    },
    {
      id: 'hr',
      title: 'HR Portal',
      subtitle: 'Complete people & payroll operations',
      badge: 'HR',
      tone: 'orange',
      features: [
        'Single & Excel/CSV bulk employee invitations',
        'Joining & Exit lifecycle approvals',
        '26-day Payroll, Payments & Attendance Records',
      ],
    },
    {
      id: 'admin',
      title: 'Admin / MD Portal',
      subtitle: 'Visibility across projects & finance',
      badge: 'Admin',
      tone: 'green',
      features: [
        'Deploy HR & Team Members into your workspace',
        'Active Project Finance & milestone status control',
        'Company Finance totals & View Log audit trail',
      ],
    },
  ],
  workflowSteps: [
    {
      step: '01',
      title: 'Create your organization',
      description: 'Name your company and select your team size to initialize your workspace.',
    },
    {
      step: '02',
      title: 'Sign up your Admin account',
      description: 'Complete your account sign up to launch your management dashboard.',
    },
    {
      step: '03',
      title: 'Deploy HR & team members',
      description: 'Invite HR and employees individually or via Excel/CSV to start working together.',
    },
  ],
  orgSetup: {
    badge: 'Get Started',
    headline: 'Create your organization.',
    subheadline:
      'Enter your organization name and team size below, then complete your sign up to open the dashboard.',
    points: [
      'Instant setup for Employee, HR & Admin portals',
      'Mobile-friendly navigation on every screen',
      'Ready for PostgreSQL & team Git workflows',
    ],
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
    signInPrompt: 'Already have an account?',
    signInLabel: 'Sign in',
    signUpLabel: 'Sign up',
  },
  footer: {
    tagline: 'Unified HRMS, attendance, task board, payroll, and project finance portal.',
    copyright: `© 2026 ${BRAND.NAME}. All rights reserved.`,
  },
};
