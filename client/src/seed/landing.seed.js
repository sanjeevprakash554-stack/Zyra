import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  navLinks: [
    { label: 'Features', href: '#modules' },
    { label: 'Solutions', href: '#portals' },
    { label: 'How it works', href: '#workflow' },
    { label: 'Get started', href: '#create-org' },
  ],
  hero: {
    badge: 'Modern HR & Workforce Platform',
    headline: 'Everything you need to manage people, payroll, and daily work.',
    subheadline:
      'A unified HR platform to streamline onboarding, attendance, leave management, payroll, and team operations across desktop and mobile.',
    highlights: [
      'Fast employee onboarding and centralized records',
      'Effortless daily attendance, shifts, and leave tracking',
      'Automated payroll runs, payslips, and team insights',
    ],
    trustBadges: [
      { value: 'All-in-One', label: 'HR Platform' },
      { value: 'Self-Service', label: 'Employee Access' },
      { value: 'Automated', label: 'Payroll & Leave' },
      { value: 'Web + Mobile', label: 'Responsive UI' },
    ],
  },
  modulesHeader: {
    badge: 'Platform Capabilities',
    title: 'One unified HRMS built for growing teams',
    subtitle: `Explore how ${BRAND.NAME} simplifies every stage of the employee lifecycle.`,
  },
  moduleTabs: [
    {
      id: 'people',
      tabLabel: 'People & Onboarding',
      title: 'Seamless hiring, onboarding, and people records',
      description:
        'Centralize employee profiles, send quick invitations, and manage the entire employee lifecycle from day one to exit.',
      bullets: [
        'Digital employee directory and role assignments',
        'Individual and bulk spreadsheet invitations',
        'Smooth joining and exit management',
      ],
      previewTitle: 'People Management',
      previewPill: 'Directory',
      previewTone: 'blue',
      previewRows: [
        { name: 'Onboarding Pipeline', meta: 'Automated invite & profile setup', status: 'Active', tone: 'green' },
        { name: 'Employee Directory', meta: 'Departments, roles & team status', status: 'Synced', tone: 'blue' },
        { name: 'Exit Management', meta: 'Notice period & clearance tracking', status: 'Ready', tone: 'orange' },
      ],
    },
    {
      id: 'attendance',
      tabLabel: 'Attendance & Leave',
      title: 'Accurate attendance and hassle-free leave workflows',
      description:
        'Give teams one-click check-in from anywhere while managers review attendance logs, holiday calendars, and leave requests effortlessly.',
      bullets: [
        'Daily clock-in and clock-out tracking',
        'Streamlined leave requests and quick approvals',
        'Shared team holiday and event calendar',
      ],
      previewTitle: 'Time & Attendance',
      previewPill: 'Live Sync',
      previewTone: 'green',
      previewRows: [
        { name: 'Daily Check-In', meta: 'Shift & working hours tracking', status: 'On Time', tone: 'green' },
        { name: 'Leave Approvals', meta: 'Fast status updates for managers', status: 'Reviewed', tone: 'blue' },
        { name: 'Holiday Calendar', meta: 'Company holidays & team events', status: 'Updated', tone: 'orange' },
      ],
    },
    {
      id: 'payroll',
      tabLabel: 'Payroll & Expenses',
      title: 'Reliable payroll processing and transparent payslips',
      description:
        'Calculate salaries smoothly from attendance and leave records, manage reimbursements, and provide clear monthly payslips.',
      bullets: [
        'Attendance-synced salary calculations',
        'Clear monthly payslip access for employees',
        'Reimbursement and payout status tracking',
      ],
      previewTitle: 'Payroll & Payouts',
      previewPill: 'Automated',
      previewTone: 'orange',
      previewRows: [
        { name: 'Monthly Payroll Run', meta: 'Synced with attendance & approved leave', status: 'Processed', tone: 'green' },
        { name: 'Employee Payslips', meta: 'Instant breakdown & self-service access', status: 'Available', tone: 'blue' },
        { name: 'Reimbursements', meta: 'Expense review & payout tracking', status: 'Scheduled', tone: 'orange' },
      ],
    },
    {
      id: 'projects',
      tabLabel: 'Tasks & Operations',
      title: 'Keep projects, teams, and budgets aligned',
      description:
        'Organize daily deliverables on visual task boards while leadership monitors project milestones, finances, and operational reports.',
      bullets: [
        'Visual task boards for daily team execution',
        'Project milestone and billing stage tracking',
        'Executive reports and organization insights',
      ],
      previewTitle: 'Work & Operations',
      previewPill: 'Overview',
      previewTone: 'green',
      previewRows: [
        { name: 'Team Task Board', meta: 'Track progress across work stages', status: 'In Progress', tone: 'blue' },
        { name: 'Project Milestones', meta: 'Delivery & billing stage tracking', status: 'On Track', tone: 'green' },
        { name: 'Executive Reports', meta: 'Attendance & delivery overview', status: 'Ready', tone: 'orange' },
      ],
    },
  ],
  portalsHeader: {
    title: 'Tailored experiences for every role in your company',
    subtitle: 'Give employees, HR teams, and leadership the exact tools they need.',
  },
  portals: [
    {
      id: 'user',
      title: 'Employee Self-Service',
      subtitle: 'Built for everyday clarity',
      badge: 'Employees',
      tone: 'blue',
      features: [
        'Quick daily check-in, check-out & calendar view',
        'Personal task boards & time-off requests',
        'Direct access to monthly payslips & updates',
      ],
    },
    {
      id: 'hr',
      title: 'HR Operations',
      subtitle: 'Built for people & payroll teams',
      badge: 'HR Team',
      tone: 'orange',
      features: [
        'People directory & guided employee onboarding',
        'Attendance records, leave & lifecycle management',
        'Monthly payroll processing & payout tracking',
      ],
    },
    {
      id: 'admin',
      title: 'Leadership & Finance',
      subtitle: 'Built for visibility & control',
      badge: 'Management',
      tone: 'green',
      features: [
        'Organization setup & team access management',
        'Project tracking & company-wide financial overview',
        'Operational reports & workspace activity logs',
      ],
    },
  ],
  workflowHeader: {
    title: 'Launch your HR workspace in 3 simple steps',
    subtitle: 'Get your organization up and running in minutes.',
  },
  workflowSteps: [
    {
      step: '01',
      title: 'Create your organization',
      description: 'Enter your company name and team size to set up your workspace.',
    },
    {
      step: '02',
      title: 'Complete sign up',
      description: 'Create your administrator account to access your dashboard.',
    },
    {
      step: '03',
      title: 'Invite your team',
      description: 'Add HR managers and employees to collaborate across every module.',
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
    headline: 'Ready to modernize HR for your organization?',
    subheadline: 'Create your organization workspace today and bring your whole team together.',
    primaryLabel: 'Create Organization',
    secondaryLabel: 'Sign up',
  },
  footer: {
    tagline: 'Modern HR, attendance, payroll, and workforce management platform.',
    copyright: `© 2026 ${BRAND.NAME}. All rights reserved.`,
  },
};
