const ENV = require('../config/env');

function calculatePayableDays({ presentDays = 0, paidLeaves = 0, holidays = 0, halfDays = 0 }) {
  return presentDays + paidLeaves + holidays + halfDays * 0.5;
}

function calculateGrossSalary(monthlySalary = 0, attendanceSummary = {}) {
  const payableDays = calculatePayableDays(attendanceSummary);
  return Math.round((monthlySalary / ENV.WORKING_DAYS_PER_MONTH) * payableDays * 100) / 100;
}

function deriveEmploymentStatus({ joiningDate, leavingDate }) {
  const today = new Date().toISOString().slice(0, 10);
  if (leavingDate) {
    const leaveStr = new Date(leavingDate).toISOString().slice(0, 10);
    return leaveStr < today ? 'exited' : 'notice_period';
  }
  if (joiningDate) {
    const joinStr = new Date(joiningDate).toISOString().slice(0, 10);
    if (joinStr > today) return 'onboarding';
  }
  return 'active';
}

module.exports = {
  calculatePayableDays,
  calculateGrossSalary,
  deriveEmploymentStatus,
};
