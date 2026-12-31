import { ENV } from '../config/env';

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

export function estimateLeaveDays(datesStr) {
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

export function calculateRangeLeaveDays(startDate, endDate, holidayDates = []) {
  if (!startDate || !endDate) return 1;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 1;

  const holidaySet = new Set(holidayDates);
  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end && count < 60) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!holidaySet.has(iso)) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(count, 1);
}

export function calculatePayableDays(member) {
  return (member.p || 0) + (member.l || 0) + (member.h || 0) + (member.half || 0) * 0.5;
}

export function calculateGrossSalary(member) {
  const days = calculatePayableDays(member);
  return Math.round(((member.s || 0) / ENV.WORKING_DAYS_PER_MONTH) * days * 100) / 100;
}

export function calculateTotalDeductions(member) {
  return (
    Math.round(
      (Number(member?.pf || 0) + Number(member?.tax || 0) + Number(member?.otherDed || 0)) * 100
    ) / 100
  );
}

export function calculateNetSalary(member) {
  const gross = calculateGrossSalary(member);
  const ded = calculateTotalDeductions(member);
  return Math.max(0, Math.round((gross - ded) * 100) / 100);
}

export function calculateFnfBreakdown(member) {
  const grossSalary = calculateGrossSalary(member);
  const dailyRate = (member?.s || 0) / ENV.WORKING_DAYS_PER_MONTH;
  const quota = member?.paidQuota ?? 12;
  const unusedLeaves = Math.max(0, quota - (member?.l || 0));
  const leaveEncashment = Math.round(unusedLeaves * dailyRate * 100) / 100;
  const deductions = calculateTotalDeductions(member);
  const netSettlement = Math.max(
    0,
    Math.round((grossSalary + leaveEncashment - deductions) * 100) / 100
  );
  return {
    grossSalary,
    unusedLeaves,
    leaveEncashment,
    deductions,
    netSettlement,
  };
}

export function formatINR(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
