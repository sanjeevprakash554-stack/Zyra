import { useEffect, useMemo, useState } from 'react';
import { calculatePayableDays } from '../../../utils/payroll';
import { generateSampleMonthlyAttendance } from '../../../utils/dateTime';
import Modal from '../../../components/ui/Modal';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import EmployeeAvatar from './EmployeeAvatar';
import EmptyState from './EmptyState';
import { fetchAdminAttendanceHistory, isApiMode } from '../services/adminApi';

function getTodayStatusTone(status) {
  if (status === 'Present') return 'green';
  if (status === 'Late' || status === 'On Leave' || status === 'Half Day') return 'orange';
  return 'red';
}

export default function AdminAttendanceModal({
  record,
  monthOption,
  token = null,
  onClose,
}) {
  const [apiRows, setApiRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!record || !isApiMode() || !token) {
      setApiRows(null);
      return undefined;
    }

    setLoading(true);
    setError('');
    fetchAdminAttendanceHistory(
      record.id,
      { month: monthOption.monthIndex + 1, year: monthOption.year },
      token
    )
      .then((res) => {
        if (!cancelled) {
          setApiRows(Array.isArray(res?.logs) ? res.logs : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Could not load server attendance history.');
          setApiRows([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [record, monthOption, token]);

  const payable = record ? calculatePayableDays(record) : 0;

  const dailyRows = useMemo(() => {
    if (!record) return [];
    if (isApiMode() && apiRows !== null) {
      return apiRows.map((log) => {
        const dt = new Date(log.workDate);
        const status = log.status || 'Present';
        return {
          date: dt.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          day: dt.toLocaleDateString('en-IN', { weekday: 'long' }),
          checkIn: log.checkInAt
            ? new Date(log.checkInAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '—',
          checkOut: log.checkOutAt
            ? new Date(log.checkOutAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '—',
          status,
          tone: getTodayStatusTone(status),
        };
      });
    }

    if (!payable) return [];
    return generateSampleMonthlyAttendance(
      record,
      monthOption.year,
      monthOption.monthIndex
    ).map((r) => ({
      ...r,
      checkIn: r.status === 'Present' ? record.checkIn || '09:15 AM' : '—',
      checkOut: r.status === 'Present' ? '06:10 PM' : '—',
    }));
  }, [record, apiRows, payable, monthOption]);

  if (!record) return null;

  return (
    <Modal title="Attendance history" wide onClose={onClose}>
      <div className="admin-att-history-head">
        <div className="admin-att-history-profile">
          <EmployeeAvatar name={record.fullName} src={record.avatarUrl} size="lg" />
          <div>
            <h3>{record.fullName}</h3>
            <p>
              {record.employeeCode} · {record.department} · {monthOption.label}
            </p>
          </div>
        </div>
        <Pill tone={getTodayStatusTone(record.todayStatus)}>Today: {record.todayStatus}</Pill>
      </div>

      <div className="admin-att-summary-grid">
        <div className="admin-summary-box">
          <span>Present</span>
          <b className="green">{record.p}</b>
        </div>
        <div className="admin-summary-box">
          <span>Paid leave</span>
          <b className="orange">{record.l}</b>
        </div>
        <div className="admin-summary-box">
          <span>Holidays</span>
          <b>{record.h}</b>
        </div>
        <div className="admin-summary-box">
          <span>Half days</span>
          <b className="orange">{record.half}</b>
        </div>
        <div className="admin-summary-box">
          <span>Payable</span>
          <b>{payable}</b>
        </div>
      </div>

      {error && (
        <p className="error-text" style={{ margin: '0 0 10px' }}>
          {error}
        </p>
      )}

      {loading ? (
        <p className="muted" style={{ textAlign: 'center', padding: 20 }}>
          Loading attendance history…
        </p>
      ) : dailyRows.length ? (
        <div className="card">
          <DataTable headers={['Date', 'Day', 'Check in', 'Check out', 'Status']}>
            {dailyRows.map((row) => (
              <tr key={row.date}>
                <td>{row.date}</td>
                <td className="muted">{row.day}</td>
                <td>{row.checkIn}</td>
                <td>{row.checkOut}</td>
                <td>
                  <Pill tone={row.tone}>{row.status}</Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : (
        <EmptyState
          title="No attendance recorded"
          description={`No attendance log entries are available for ${record.fullName} in ${monthOption.label}.`}
        />
      )}

      <p className="footer-note" style={{ marginTop: 12 }}>
        Access audit: Opening this record has been logged in the View Log (/app/audit).
      </p>

      <div className="modal-actions">
        <button type="button" className="btn secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
