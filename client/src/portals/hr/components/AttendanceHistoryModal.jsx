import { calculatePayableDays } from '../../../utils/payroll';
import { formatMinutesToHours } from '../../../utils/dateTime';
import Modal from '../../../components/ui/Modal';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import StatCard from '../../../components/ui/StatCard';

function formatOther(member) {
  const parts = [];
  if (member.h) parts.push(`${member.h} holiday${member.h > 1 ? 's' : ''}`);
  if (member.half) parts.push(`${member.half} half day${member.half > 1 ? 's' : ''}`);
  return parts.length ? parts.join(' · ') : 'None';
}

export default function AttendanceHistoryModal({ member, onClose }) {
  const payable = calculatePayableDays(member);
  const realLogs = member.logs || [];

  return (
    <Modal wide onClose={onClose}>
      <h2>{member.n} · Attendance Summary</h2>

      <div
        className="grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          marginBottom: 16,
        }}
      >
        <StatCard
          label="Hours today"
          value={member.todayMinutes ? formatMinutesToHours(member.todayMinutes) : '0h 00m'}
          note={member.totalMinutes ? `Total logged: ${formatMinutesToHours(member.totalMinutes)}` : 'No check-ins yet'}
        />
        <StatCard
          label="Days worked (Month)"
          value={`${member.p} days`}
          note={`Payable days: ${payable}`}
        />
        <StatCard label="Leaves" value={member.l} note="Paid leaves taken" />
        <StatCard label="Other" value={formatOther(member)} note="Holidays & half days" />
      </div>

      {realLogs.length ? (
        <div className="card">
          <div className="section-head">
            <h2>Check-in &amp; Check-out History</h2>
            <Pill tone="green">{realLogs.length} session(s)</Pill>
          </div>
          <DataTable headers={['Date', 'Check in', 'Check out', 'Hours', 'Status']}>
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
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            No check-in or check-out sessions recorded yet for this employee.
          </p>
        </div>
      )}

      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
