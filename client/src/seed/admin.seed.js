export const INITIAL_PROJECTS = [
  {
    id: 1,
    n: 'Sample Project A',
    t: [1, 3],
    doc: 'Service agreement',
    m: [
      { id: 1, title: '30% advance', amount: 150000, status: 'Paid' },
      { id: 2, title: '40% after demo', amount: 200000, status: 'Invoiced' },
      { id: 3, title: '30% on delivery', amount: 150000, status: 'Not due' },
    ],
  },
  {
    id: 2,
    n: 'Sample Project B',
    t: [5],
    doc: 'Terms of service',
    m: [
      { id: 4, title: 'Setup fee', amount: 60000, status: 'Overdue' },
      { id: 5, title: 'Final delivery', amount: 140000, status: 'Not due' },
    ],
  },
];

export const MILESTONE_LABELS = {
  'Not due': 'Not yet due',
  Invoiced: 'Bill sent, waiting',
  Paid: 'Money received',
  Overdue: 'Payment late',
};

export const INITIAL_TEAM_ACTIVITY = [
  { initials: 'AK', title: 'Arun completed a task', detail: 'Updated HRMS profile page · 10 min ago' },
  { initials: 'SR', title: 'Sara checked in', detail: 'Today · 9:12 AM' },
  { initials: 'VK', title: 'Vikram requested leave', detail: 'Today · 8:45 AM' },
];

export const INITIAL_VIEW_LOGS = [];
