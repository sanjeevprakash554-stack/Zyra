import { ENV } from '../config/env';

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
