import { Clock, X } from 'lucide-react';
import { calculatePayableDays } from '../../../utils/payroll';
import { formatMinutesToHours } from '../../../utils/dateTime';
import Modal from '../../../components/ui/Modal';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';

function formatOtherSummary(member) {
  const parts = [];
  if (member.h) parts.push(`${member.h} holiday${member.h > 1 ? 's' : ''}`);
  if (member.half) parts.push(`${member.half} half day${member.half > 1 ? 's' : ''}`);
  return parts.length ? parts.join(', ') : 'None';
}

export default function AttendanceHistoryModal({ member, onClose }) {
  const payable = calculatePayableDays(member);
  const realLogs = member.logs || [];
  const initials = (member.n || 'E')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Modal wide onClose={onClose}>
      <div className="att-modal-head">
        <div className="person">
          <div className="mini-avatar" style={{ width: 38, height: 38, fontSize: 13 }}>
            {initials}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>{member.n}</h2>
            <small className="muted">
              Attendance summary · Payable days: {payable}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="att-modal-close"
          onClick={onClose}
          aria-label="Close modal"
        >
          <X size={16} />
        </button>
      </div>

      <div className="att-summary-grid">
        <div className="att-tile">
          <span className="att-tile-label">Hours today</span>
          <span className="att-tile-value">
            {member.todayMinutes ? formatMinutesToHours(member.todayMinutes) : '0h 00m'}
          </span>
          <span className="att-tile-note">
            {member.totalMinutes
              ? `Total: ${formatMinutesToHours(member.totalMinutes)}`
              : 'No check-ins yet'}
          </span>
        </div>

        <div className="att-tile">
          <span className="att-tile-label">Days worked</span>
          <span className="att-tile-value">{member.p} days</span>
          <span className="att-tile-note">This month</span>
        </div>

        <div className="att-tile">
          <span className="att-tile-label">Leaves</span>
          <span className="att-tile-value">
            {member.l} {member.l === 1 ? 'day' : 'days'}
          </span>
          <span className="att-tile-note">Paid leaves</span>
        </div>

        <div className="att-tile">
          <span className="att-tile-label">Other</span>
          <span className="att-tile-value">{formatOtherSummary(member)}</span>
          <span className="att-tile-note">Holidays &amp; half days</span>
        </div>
      </div>

      {realLogs.length ? (
        <div className="card" style={{ boxShadow: 'none' }}>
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
        <div className="att-empty-box">
          <Clock size={20} />
          <b style={{ color: 'var(--ink)', fontSize: 13 }}>No check-in sessions yet</b>
          <span style={{ fontSize: 12 }}>
            Daily check-in and check-out logs will appear here once recorded.
          </span>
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
