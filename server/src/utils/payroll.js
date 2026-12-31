const ENV = require('../config/env');

const MONTH_INDEX = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseFlexibleDate(raw, fallbackYear = new Date().getFullYear()) {
  const text = String(raw || '').trim();
  if (!text) return null;

  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])));
  }

  const monthDayMatch = text.match(/^([A-Za-z]{3,})\s+(\d{1,2})(?:,?\s*(\d{4}))?$/);
  if (monthDayMatch) {
    const m = MONTH_INDEX[monthDayMatch[1].slice(0, 3).toLowerCase()];
    if (m !== undefined) {
      const y = monthDayMatch[3] ? Number(monthDayMatch[3]) : fallbackYear;
      return new Date(Date.UTC(y, m, Number(monthDayMatch[2])));
    }
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function estimateLeaveDays(datesStr) {
  const text = String(datesStr || '').trim();
  if (!text) return 1;

  const rangeParts = text.split(/\s*[–—]\s*|\s+to\s+|\s+-\s+/i).filter(Boolean);
  if (rangeParts.length === 2) {
    const start = parseFlexibleDate(rangeParts[0]);
    const end = parseFlexibleDate(rangeParts[1], start ? start.getUTCFullYear() : undefined);
    if (start && end && end >= start) {
      const diffDays = Math.round((end - start) / 86400000) + 1;
      return Math.min(Math.max(diffDays, 1), 31);
    }
  }

  const commaParts = text.split(',').map((s) => s.trim()).filter(Boolean);
  if (commaParts.length > 1) {
    return Math.min(commaParts.length, 31);
  }

  return 1;
}

function calculateWorkingLeaveDays(startDate, endDate, holidayIsoDates = []) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 1;
  }
  const holidaySet = new Set(holidayIsoDates);
  let count = 0;
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  while (cursor <= endUtc && count < 60) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!holidaySet.has(iso)) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(count, 1);
}

function calculatePayableDays({ presentDays = 0, paidLeaves = 0, holidays = 0, halfDays = 0 }) {
  return presentDays + paidLeaves + holidays + halfDays * 0.5;
}

function calculateGrossSalary(monthlySalary = 0, attendanceSummary = {}) {
  const payableDays = calculatePayableDays(attendanceSummary);
  return Math.round((monthlySalary / ENV.WORKING_DAYS_PER_MONTH) * payableDays * 100) / 100;
}

function calculateTotalDeductions({ pfDeduction = 0, taxDeduction = 0, otherDeduction = 0 } = {}) {
  return Math.round((Number(pfDeduction || 0) + Number(taxDeduction || 0) + Number(otherDeduction || 0)) * 100) / 100;
}

function calculateNetSalary(monthlySalary = 0, summary = {}) {
  const gross = calculateGrossSalary(monthlySalary, summary);
  const deductions = calculateTotalDeductions(summary);
  return Math.max(0, Math.round((gross - deductions) * 100) / 100);
}

function calculateFnfSettlement(user = {}) {
  const monthlySalary = Number(user.monthlySalary || 0);
  const dailyRate = monthlySalary / ENV.WORKING_DAYS_PER_MONTH;
  const grossSalary = calculateGrossSalary(monthlySalary, user);
  const unusedPaidLeaves = Math.max(0, Number(user.paidLeaveQuota || 12) - Number(user.paidLeaves || 0));
  const leaveEncashment = Math.round(unusedPaidLeaves * dailyRate * 100) / 100;
  const deductions = calculateTotalDeductions(user);
  const netSettlement = Math.max(0, Math.round((grossSalary + leaveEncashment - deductions) * 100) / 100);
  return {
    grossSalary,
    unusedPaidLeaves,
    leaveEncashment,
    deductions,
    netSettlement,
  };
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

function formatEmployeeCode(id) {
  return `ZYR-${String(id).padStart(4, '0')}`;
}

module.exports = {
  estimateLeaveDays,
  calculateWorkingLeaveDays,
  calculatePayableDays,
  calculateGrossSalary,
  calculateTotalDeductions,
  calculateNetSalary,
  calculateFnfSettlement,
  deriveEmploymentStatus,
  formatEmployeeCode,
};
