import * as XLSX from 'xlsx';
import { BRAND } from '../config/brand';

export function csvEscape(val) {
  let s = String(val ?? '');
  // Neutralize spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function downloadCsv(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadInviteTemplate() {
  const csv = 'email,access\narun@company.com,employee\nsara@company.com,admin\n';
  downloadCsv(csv, `${BRAND.NAME.toLowerCase()}-invitation-template.csv`);
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && line[i + 1] === '"' && quoted) {
      cur += '"';
      i++;
    } else if (c === '"') {
      quoted = !quoted;
    } else if (c === ',' && !quoted) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur.trim());
  return out;
}

export async function parseInviteSpreadsheet(file, existingInvitations = []) {
  let rows = [];

  if (file.name.toLowerCase().endsWith('.csv')) {
    const txt = await file.text();
    const lines = txt
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((x) => x.trim());
    if (lines.length) {
      const headers = parseCsvLine(lines[0]).map((x) => x.toLowerCase());
      rows = lines.slice(1).map((line) => {
        const vals = parseCsvLine(line);
        const obj = {};
        headers.forEach((h, i) => {
          obj[h] = vals[i] || '';
        });
        return obj;
      });
    }
  } else {
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  }

  const normalized = rows.map((r) => {
    const obj = {};
    Object.keys(r).forEach((k) => {
      obj[String(k).trim().toLowerCase()] = String(r[k] ?? '').trim();
    });
    return obj;
  });

  if (!normalized.length) {
    throw new Error('The selected file has no employee rows.');
  }
  if (!Object.keys(normalized[0]).includes('email')) {
    throw new Error('Required column "email" was not found. Download the template and use the email header.');
  }

  const seen = new Set();
  const validRows = [];
  const issues = [];

  normalized.forEach((r, idx) => {
    const email = (r.email || '').trim().toLowerCase();
    if (!email) return;
    const access = (r.access || 'employee').trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      issues.push(`Row ${idx + 2}: invalid email ${email}`);
      return;
    }
    if (!['employee', 'admin', 'hr'].includes(access)) {
      issues.push(`Row ${idx + 2}: access must be employee, hr or admin`);
      return;
    }
    if (seen.has(email)) {
      issues.push(`Duplicate in file: ${email}`);
      return;
    }
    seen.add(email);
    if (existingInvitations.some((i) => i.email === email && i.status === 'Pending')) {
      issues.push(`Already invited: ${email}`);
      return;
    }
    validRows.push({ email, access });
  });

  return { validRows, issues };
}
