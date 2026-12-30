export const LANDING_SEED = {
  brandName: 'WorkTrack',
  badge: 'Organization & HR Portal · Zyra',
  headline: 'One workspace for your employees, HR operations, and company finance.',
  subheadline:
    'Track daily attendance, manage project tasks and milestones, run 26-day payroll, handle onboarding and resignations, and review company-wide metrics on desktop or mobile.',
  primaryCta: 'Sign in to Portal',
  secondaryCta: 'Explore Portals',
  portals: [
    {
      id: 'user',
      title: 'Employee Portal',
      subtitle: 'Built for day-to-day work',
      badge: 'User',
      features: [
        'One-tap attendance check-in & check-out',
        'Kanban Task Board & personal deadlines',
        'Leave requests & monthly Payslip + resignation',
      ],
    },
    {
      id: 'hr',
      title: 'HR Portal',
      subtitle: 'People, onboarding & payroll',
      badge: 'HR',
      features: [
        'Single & bulk Excel/CSV employee invitations',
        'Joining & Exit lifecycle approvals',
        '26-day Payroll calculation, Payments & Attendance Records',
      ],
    },
    {
      id: 'admin',
      title: 'Admin / MD Portal',
      subtitle: 'Projects, finance & governance',
      badge: 'Admin',
      features: [
        'Active Project Finance & milestone tracking',
        'Company Finance overview (received, pending, overdue)',
        'Attendance View Log audit trail & Reports',
      ],
    },
  ],
  highlights: [
    {
      title: 'Desktop & Mobile Friendly',
      description: 'Collapsible sidebar drawer and bottom mobile navigation bar for every screen size.',
    },
    {
      title: 'Role-Based Access Control',
      description: 'Separate workspaces and route guards for Employees, HR, and Management.',
    },
    {
      title: 'Audit & Document Transparency',
      description: 'Every attendance history view is logged, with clear document mapping per module.',
    },
  ],
  footerNote: 'WorkTrack Organization & HR Portal · Built for 3-portal team collaboration on Zyra.',
};
