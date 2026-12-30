import { BRAND } from '../config/brand';

export const LANDING_SEED = {
  brandName: BRAND.NAME,
  navLinks: [
    { label: 'Why Us', href: '#benefits' },
    { label: 'Highlights', href: '#highlights' },
    { label: 'How it works', href: '#workflow' },
    { label: 'Get started', href: '#create-org' },
  ],
  hero: {
    badge: 'Modern HR & Workforce Platform',
    headline: 'Everything you need to support your people and grow your business.',
    subheadline:
      'A simple, modern HR platform designed to help organizations stay organized, save time, and create a great workplace experience.',
    highlights: [
      'Clean, easy-to-use interface for every team member',
      'Designed for fast-moving startups and growing companies',
      'Seamless experience across desktop and mobile devices',
    ],
    trustBadges: [
      { value: 'Fast Setup', label: 'Ready in Minutes' },
      { value: 'Cloud Ready', label: 'Access Anywhere' },
      { value: 'Secure', label: 'Structured Access' },
      { value: 'Responsive', label: 'Web & Mobile' },
    ],
  },
  benefitsHeader: {
    badge: `Why ${BRAND.NAME}`,
    title: 'Built for modern teams that value simplicity',
    subtitle: 'Focus on growing your company while keeping workplace operations effortless.',
  },
  benefits: [
    {
      title: 'Save Hours Every Week',
      description:
        'Cut down manual follow-ups and scattered spreadsheets with one clean digital workspace.',
    },
    {
      title: 'Designed for Clarity',
      description:
        'Simple, distraction-free screens make everyday workplace tasks quick for everyone.',
    },
    {
      title: 'Scales With Your Team',
      description:
        'Start small with a few teammates and expand smoothly as your organization grows.',
    },
    {
      title: 'Work From Anywhere',
      description:
        'Responsive design ensures your team stays connected on office desktops and mobile phones.',
    },
  ],
  highlightsSection: {
    title: 'A reliable foundation for every growing organization',
    subtitle: 'Built with speed, consistency, and workplace trust at the center.',
    cards: [
      {
        title: 'Faster Team Alignment',
        badge: 'Productivity',
        tone: 'blue',
        description:
          'Keep managers and teammates aligned on daily schedules, priorities, and updates without endless back-and-forth.',
      },
      {
        title: 'Smooth Onboarding Experience',
        badge: 'People First',
        tone: 'orange',
        description:
          'Give every new hire a welcoming, structured start from day one so they can contribute faster.',
      },
      {
        title: 'Structured & Dependable',
        badge: 'Security',
        tone: 'green',
        description:
          'Organize company information cleanly with clear boundaries and reliable access controls.',
      },
    ],
  },
  workflowHeader: {
    title: 'Get started in 3 simple steps',
    subtitle: 'Launch your company workspace in just a couple of minutes.',
  },
  workflowSteps: [
    {
      step: '01',
      title: 'Create your organization',
      description: 'Enter your company name and team size to initialize your workspace.',
    },
    {
      step: '02',
      title: 'Complete sign up',
      description: 'Set up your account credentials to enter your workspace.',
    },
    {
      step: '03',
      title: 'Invite your team',
      description: 'Bring your team onboard and start collaborating right away.',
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
    headline: 'Ready to set up your organization workspace?',
    subheadline: 'Get started today and give your team a cleaner way to work together.',
    primaryLabel: 'Create Organization',
    secondaryLabel: 'Sign up',
  },
  footer: {
    tagline: 'Simple, modern organization and workforce platform.',
    copyright: `© 2026 ${BRAND.NAME}. All rights reserved.`,
  },
};
