export function timeNow(date = new Date()) {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateIN(dateValue) {
  return new Date(dateValue).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTodayLabel() {
  return new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMinutesToHours(minutes = 0) {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function calculateTodayWorkProgress(todayLogs = [], now = new Date(), targetHours = 8) {
  let totalMs = 0;
  for (const entry of todayLogs) {
    if (!entry?.checkInAt) continue;
    const start = new Date(entry.checkInAt).getTime();
    const end = entry.checkOutAt ? new Date(entry.checkOutAt).getTime() : now.getTime();
    if (end > start) {
      totalMs += end - start;
    }
  }

  const totalMinutes = Math.floor(totalMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const targetMs = targetHours * 3600 * 1000;
  const percent = targetMs > 0 ? Math.min(100, Math.round((totalMs / targetMs) * 100)) : 0;

  return {
    totalMs,
    formattedWorked: `${hours}h ${String(mins).padStart(2, '0')}m`,
    percent,
  };
}

export function getMonthGrid(year = 2026, monthIndex = 11) {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  return { firstDay, totalDays };
}

export function generateSampleMonthlyAttendance(member, year = 2027, monthIndex = 0) {
  let p = member.p || 0;
  let l = member.l || 0;
  let h = member.half || 0;
  const rows = [];
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();

  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(year, monthIndex, d);
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!dt.getDay() || (member.j && iso < member.j)) continue;

    let status = 'Absent';
    let tone = 'red';
    if (d === 26 && member.h) {
      status = 'Holiday';
      tone = 'blue';
    } else if (p > 0) {
      p--;
      status = 'Present';
      tone = 'green';
    } else if (l > 0) {
      l--;
      status = 'Paid leave';
      tone = 'orange';
    } else if (h > 0) {
      h--;
      status = 'Half day';
      tone = 'orange';
    }

    rows.push({
      date: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      day: dt.toLocaleDateString('en-IN', { weekday: 'long' }),
      status,
      tone,
    });
  }

  return rows;
}
