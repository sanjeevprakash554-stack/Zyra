import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  headerTag: 'Workforce OS',
  hero: {
    badge: `${BRAND.NAME} · All-in-One HR & Operations Platform`,
    headline: 'A calmer, simpler way to run your organization.',
    subheadline:
      'Attendance, leave, recruitment, payroll, performance, and HR helpdesk — unified in one clean workspace.',
    primaryCta: 'Get started',
    secondaryCta: 'Sign in',
  },
  pillars: [
    {
      title: 'People & Recruitment',
      description:
        'Employee IDs, KYC document vault, hiring pipeline, onboarding checklists, and exit FnF.',
    },
    {
      title: 'Time, Leave & Payroll',
      description:
        'Live check-ins, leave balances, company holidays, salary deductions, and PDF payslips.',
    },
    {
      title: 'Performance & Helpdesk',
      description:
        'Appraisal reviews, increments, promotions, and HR ticket & letter requests.',
    },
  ],
  workflowSteps: [
    { step: '01', title: 'Create organization' },
    { step: '02', title: 'Invite your team' },
    { step: '03', title: 'Run HR & payroll' },
  ],
  orgSetup: {
    title: 'Create your organization',
    subtitle: 'Step 1 of 2 · Tell us about your organization.',
    teamSizes: ['1 – 10 employees', '11 – 50 employees', '51 – 200 employees', '200+ employees'],
    industries: ['Technology', 'Services', 'Finance', 'Healthcare', 'Education', 'Other'],
    nextLabel: 'Continue to Sign up',
  },
  signup: {
    title: 'Create your account',
    subtitle: 'Step 2 of 2 · Complete your sign up to open the dashboard.',
    buttonLabel: 'Sign up & Open Dashboard',
  },
  authLabels: {
    signInPrompt: 'Already have an organization?',
    signInLabel: 'Sign in',
    signUpLabel: 'Get started',
  },
  footer: {
    tagline: 'Structured HR, attendance, payroll & team operations for modern organizations.',
    copyright: `© 2026 ${BRAND.NAME}. All rights reserved.`,
  },
};
