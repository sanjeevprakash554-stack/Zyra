import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  navLinks: [
    { label: 'Overview', href: '#overview' },
    { label: 'How it works', href: '#steps' },
  ],
  hero: {
    badge: `${BRAND.NAME} · Modern Workforce Platform`,
    headline: 'A calmer, simpler way to run your organization.',
    subheadline:
      'One clean workspace for teams, attendance, and daily operations — built to feel effortless on desktop and mobile.',
    primaryCta: 'Get started',
    secondaryCta: 'Sign in',
    snapshotStats: [
      { label: 'Setup time', value: '< 2 min' },
      { label: 'Team experience', value: 'Web & Mobile' },
      { label: 'Workspace', value: 'All-in-One' },
    ],
  },
  pillarsHeader: {
    title: 'Designed for clarity, not clutter',
    subtitle: 'Everything your organization needs to stay aligned from day one.',
  },
  pillars: [
    {
      title: 'People First',
      description: 'Bring employees and HR together in one welcoming, structured workspace.',
    },
    {
      title: 'Effortless Rhythm',
      description: 'Keep daily schedules, attendance, and approvals simple and transparent.',
    },
    {
      title: 'Built to Grow',
      description: 'Start with a small team and scale smoothly without switching tools.',
    },
  ],
  stepsHeader: {
    title: 'Three steps to your workspace',
  },
  workflowSteps: [
    {
      step: '01',
      title: 'Name your organization',
      description: 'Enter your company name and team size.',
    },
    {
      step: '02',
      title: 'Create your account',
      description: 'Set up your admin sign-in details.',
    },
    {
      step: '03',
      title: 'Enter your dashboard',
      description: 'Invite your team and start working together.',
    },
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
    signUpLabel: 'Sign up',
  },
  footer: {
    copyright: `© 2026 ${BRAND.NAME}. Simple organization & workforce software.`,
  },
};
