import { calculatePayableDays } from '../../../utils/payroll';
import { formatMinutesToHours, generateSampleMonthlyAttendance } from '../../../utils/dateTime';
import Modal from '../../../components/ui/Modal';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';

export default function AttendanceHistoryModal({ member, onClose }) {
  const payable = calculatePayableDays(member);
  const realLogs = member.logs || [];
  const hasRealLogs = realLogs.length > 0;
  const fallbackRows = !hasRealLogs && payable ? generateSampleMonthlyAttendance(member) : [];

  return (
    <Modal wide onClose={onClose}>
      <h2>{member.n} · Attendance &amp; Hours</h2>

      <div className="card" style={{ marginBottom: 16 }}>
        <DataTable
          headers={[
            'Present',
            'Paid leave',
            'Holidays',
            'Half days',
            'Payable days',
            'Today hours',
            'Total hours',
            'Avg / day',
          ]}
        >
          <tr>
            <td>{member.p}</td>
            <td>{member.l}</td>
            <td>{member.h}</td>
            <td>{member.half}</td>
            <td>
              <b>{payable}</b>
            </td>
            <td>{member.todayMinutes ? formatMinutesToHours(member.todayMinutes) : '—'}</td>
            <td>
              <b>{member.totalMinutes ? formatMinutesToHours(member.totalMinutes) : '—'}</b>
            </td>
            <td>{member.avgDailyMinutes ? formatMinutesToHours(member.avgDailyMinutes) : '—'}</td>
          </tr>
        </DataTable>
      </div>

      {hasRealLogs ? (
        <div className="card">
          <div className="section-head">
            <h2>Check-in &amp; Check-out Sessions</h2>
            <Pill tone="green">Live server logs</Pill>
          </div>
          <DataTable headers={['Date', 'Check in', 'Check out', 'Hours worked', 'Status']}>
            {realLogs.map((log) => (
              <tr key={log.id}>
                <td>{log.date}</td>
                <td>{log.checkIn}</td>
                <td>{log.checkOut}</td>
                <td>
                  <b>{log.hours}</b>
                </td>
                <td>
                  <Pill tone={log.status === 'Working' ? 'blue' : 'green'}>{log.status}</Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : fallbackRows.length ? (
        <div className="card">
          <div className="section-head">
            <h2>Monthly Day Summary</h2>
            <span className="muted">No individual check-in timestamps recorded yet</span>
          </div>
          <DataTable headers={['Date', 'Day', 'Status']}>
            {fallbackRows.map((r) => (
              <tr key={r.date}>
                <td>{r.date}</td>
                <td>{r.day}</td>
                <td>
                  <Pill tone={r.tone}>{r.status}</Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : (
        <p className="muted">No attendance check-ins recorded yet.</p>
      )}

      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
