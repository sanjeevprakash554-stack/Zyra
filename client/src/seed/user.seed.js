export const TASK_STATUSES = ['To Do', 'In Progress', 'Review', 'Completed'];

export const INITIAL_TASKS = [
  {
    id: 1,
    title: 'Update HRMS attendance page',
    desc: 'Improve check-in and check-out layout.',
    assignee: 'Teenu',
    due: 'Dec 30',
    status: 'In Progress',
    tag: 'Development',
  },
  {
    id: 2,
    title: 'Prepare vendor follow-up list',
    desc: 'Review pending staffing partner responses.',
    assignee: 'Teenu',
    due: 'Dec 30',
    status: 'To Do',
    tag: 'Recruitment',
  },
  {
    id: 3,
    title: 'Test employee login flow',
    desc: 'Check validation and error messages.',
    assignee: 'Arun',
    due: 'Dec 31',
    status: 'Review',
    tag: 'QA',
  },
  {
    id: 4,
    title: 'Update company presentation',
    desc: 'Refresh product overview slides.',
    assignee: 'Sara',
    due: 'Jan 02',
    status: 'Completed',
    tag: 'Marketing',
  },
  {
    id: 5,
    title: 'Fix leave request button',
    desc: 'Verify the leave form on mobile.',
    assignee: 'Arun',
    due: 'Jan 03',
    status: 'To Do',
    tag: 'Development',
  },
];

export const TASK_ASSIGNEES = ['Teenu', 'Arun', 'Sara'];
export const DEPARTMENTS = [
  'Engineering',
  'Human Resources',
  'Sales',
  'Finance',
  'Operations',
  'Marketing',
  'Other',
];
