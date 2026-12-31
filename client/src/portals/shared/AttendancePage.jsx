import { useEffect, useState } from 'react';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import ProgressBar from '../../components/ui/ProgressBar';
import { calculateTodayWorkProgress, timeNow } from '../../utils/dateTime';
import { useWorkspace } from '../../context/WorkspaceContext';

export default function AttendancePage() {
  const {
    checkedIn,
    checkedOutToday,
    checkinTime,
    checkoutTime,
    todayLogs,
    toggleAttendance,
    attendanceHistory,
  } = useWorkspace();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const workProgress = calculateTodayWorkProgress(todayLogs, now, 8);

  const statusText = checkedIn
    ? `Checked in at ${timeNow(checkinTime)}`
    : checkedOutToday
      ? `Last checked out at ${timeNow(checkoutTime)} (Checked in at ${timeNow(checkinTime)})`
      : 'Not checked in yet';

  const pillTone = checkedIn ? 'green' : checkedOutToday ? 'green' : 'blue';
  const pillLabel = checkedIn ? 'Working' : checkedOutToday ? 'Checked out' : 'Not checked in';

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Attendance</h1>
          <div className="muted">Record your working day and review attendance history.</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Today&apos;s attendance</h2>
          <Pill tone={pillTone}>{pillLabel}</Pill>
        </div>

        <div className="attendance-box">
          <div>
            <div className="clock">
              {timeNow(now)}
              <small>Current local time</small>
            </div>
          </div>
          <button className="btn" onClick={toggleAttendance}>
            {checkedIn ? 'Check out' : 'Check in'}
          </button>
        </div>

        <ProgressBar percent={workProgress.percent} />
        <div className="stat-note" style={{ marginTop: 8 }}>
          Worked today: <b>{workProgress.formattedWorked}</b> · Target working day: 8 hours (
          {workProgress.percent}%)
        </div>

        <p className="muted" style={{ marginBottom: 0, marginTop: 10 }}>
          {statusText}
        </p>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Attendance history</h2>
          <span className="muted">Recent logs</span>
        </div>
        <DataTable headers={['Date', 'Check in', 'Check out', 'Hours', 'Status']}>
          {attendanceHistory.length ? (
            attendanceHistory.map((row, idx) => (
              <tr key={row.id || `${row.date}-${idx}`}>
                <td>{row.date}</td>
                <td>{row.checkIn}</td>
                <td>{row.checkOut}</td>
                <td>{row.hours}</td>
                <td>
                  <Pill tone={row.status === 'Present' ? 'green' : 'orange'}>{row.status}</Pill>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="muted">
                No attendance logs recorded yet.
              </td>
            </tr>
          )}
        </DataTable>
      </div>
    </div>
  );
}
