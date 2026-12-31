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

export function calculatePayableDays(member) {
  return (member.p || 0) + (member.l || 0) + (member.h || 0) + (member.half || 0) * 0.5;
}

export function calculateGrossSalary(member) {
  const days = calculatePayableDays(member);
  return Math.round(((member.s || 0) / ENV.WORKING_DAYS_PER_MONTH) * days * 100) / 100;
}

export function formatINR(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
