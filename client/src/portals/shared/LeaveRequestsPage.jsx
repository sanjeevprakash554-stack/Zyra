import { useState } from 'react';
import { Calendar as CalendarIcon, Trash2 } from 'lucide-react';
import { ROLES } from '../../config/roles';
import { calculateRangeLeaveDays } from '../../utils/payroll';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import Modal from '../../components/ui/Modal';
import StatCard from '../../components/ui/StatCard';

function parseReviewer(reviewedBy) {
  if (!reviewedBy) return { name: '', role: null };
  const match = String(reviewedBy).match(/^(.*?)\s+\((HR|Manager|Admin)\)$/i);
  if (!match) return { name: reviewedBy, role: null };
  const normalizedRole = match[2].toLowerCase() === 'hr' ? 'HR' : 'Manager';
  return { name: match[1].trim(), role: normalizedRole };
}

export default function LeaveRequestsPage() {
  const { user, role } = useAuth();
  const {
    leaves,
    leaveBalances,
    holidays,
    submitLeave,
    updateLeaveStatus,
    addHoliday,
    deleteHoliday,
  } = useWorkspace();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);

  const applicantName =
    user?.fullName || (role === ROLES.HR ? 'Sara R' : role === ROLES.ADMIN ? 'Priya M' : 'Teenu S');
  const canReviewLeaves = role === ROLES.HR || role === ROLES.ADMIN;

  const [leaveType, setLeaveType] = useState('Paid');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState('Public');

  const visibleLeaves =
    role === ROLES.USER
      ? leaves.filter((l) => (user?.id && l.userId ? l.userId === user.id : l.name === applicantName))
      : leaves;
  const pendingCount = visibleLeaves.filter((l) => l.status === 'Pending').length;

  const myBalance =
    leaveBalances.find((b) =>
      user?.id && b.userId ? b.userId === user.id : b.fullName === applicantName
    ) || leaveBalances[0];

  const holidayDates = holidays.map((h) => h.holidayDate);
  const previewDays = startDate
    ? calculateRangeLeaveDays(startDate, endDate || startDate, holidayDates)
    : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!startDate) {
      showToast('Select a start date');
      return;
    }
    const effectiveEnd = endDate && endDate >= startDate ? endDate : startDate;
    const formatted =
      startDate === effectiveEnd ? startDate : `${startDate} – ${effectiveEnd}`;
    await submitLeave({
      name: applicantName,
      leaveType,
      startDate,
      endDate: effectiveEnd,
      dates: formatted,
      reason: reason.trim() || '—',
    });
    setStartDate('');
    setEndDate('');
    setReason('');
    setModalOpen(false);
  }

  async function handleAddHoliday(e) {
    e.preventDefault();
    if (!holidayName.trim() || !holidayDate) {
      showToast('Enter holiday name and date');
      return;
    }
    await addHoliday({ name: holidayName.trim(), holidayDate, type: holidayType });
    setHolidayName('');
    setHolidayDate('');
    setHolidayModalOpen(false);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Leave &amp; holidays</h1>
          <div className="muted">
            Track leave balances, submit date-range requests, and view company holidays.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {role !== ROLES.USER && (
            <button className="btn secondary" onClick={() => setHolidayModalOpen(true)}>
              ＋ Add holiday
            </button>
          )}
          <button className="btn" onClick={() => setModalOpen(true)}>
            ＋ Request leave
          </button>
        </div>
      </div>

      {myBalance && (
        <div className="grid stats">
          <StatCard
            label="Paid leave balance"
            value={`${myBalance.paid.remaining} / ${myBalance.paid.quota}`}
            note={`${myBalance.paid.used} days used`}
            icon={<CalendarIcon size={17} />}
          />
          <StatCard
            label="Casual leave balance"
            value={`${myBalance.casual.remaining} / ${myBalance.casual.quota}`}
            note={`${myBalance.casual.used} days used`}
            icon={<CalendarIcon size={17} />}
          />
          <StatCard
            label="Sick leave balance"
            value={`${myBalance.sick.remaining} / ${myBalance.sick.quota}`}
            note={`${myBalance.sick.used} days used`}
            icon={<CalendarIcon size={17} />}
          />
          <StatCard
            label="Upcoming holidays"
            value={holidays.length}
            note="Excluded from leave days"
            icon={<CalendarIcon size={17} />}
          />
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
            <h2>Leave requests</h2>
            <Pill tone="orange">{pendingCount} pending</Pill>
          </div>

          <DataTable
            headers={['Employee', 'Type', 'Dates', 'Days', 'Reason', 'Status', 'Reviewed by', 'Action']}
          >
            {visibleLeaves.length ? (
              visibleLeaves.map((l) => {
                const tone =
                  l.status === 'Approved' ? 'green' : l.status === 'Rejected' ? 'red' : 'orange';
                const reviewer = parseReviewer(l.reviewedBy);
                return (
                  <tr key={l.id}>
                    <td>
                      <b>{l.name}</b>
                    </td>
                    <td>
                      <Pill tone="blue">{l.leaveType || 'Paid'}</Pill>
                    </td>
                    <td>{l.dates}</td>
                    <td>{l.daysCount || 1}</td>
                    <td>{l.reason}</td>
                    <td>
                      <Pill tone={tone}>{l.status}</Pill>
                    </td>
                    <td>
                      {l.status !== 'Pending' && reviewer.name ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span>
                            {l.status === 'Rejected' ? 'Rejected' : 'Approved'} by{' '}
                            <b>{reviewer.name}</b>
                          </span>
                          {reviewer.role && (
                            <Pill tone={reviewer.role === 'HR' ? 'blue' : 'green'}>
                              {reviewer.role}
                            </Pill>
                          )}
                        </div>
                      ) : (
                        <span className="muted">Pending review</span>
                      )}
                    </td>
                    <td>
                      {l.status === 'Pending' && canReviewLeaves ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn small soft"
                            onClick={() => updateLeaveStatus(l.id, 'Approved')}
                          >
                            Approve
                          </button>
                          <button
                            className="btn small secondary"
                            onClick={() => updateLeaveStatus(l.id, 'Rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} className="muted">
                  No leave requests found.
                </td>
              </tr>
            )}
          </DataTable>
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Company holiday list</h2>
            <Pill tone="green">{holidays.length} holidays</Pill>
          </div>
          {holidays.length ? (
            holidays.map((h) => (
              <div className="activity" key={h.id}>
                <span className="dot green" />
                <div className="activity-main">
                  <b>{h.name}</b>
                  <small>{h.holidayDate}</small>
                </div>
                <Pill tone="green">{h.type}</Pill>
                {role !== ROLES.USER && (
                  <button
                    type="button"
                    className="btn small danger"
                    onClick={() => deleteHoliday(h.id)}
                    aria-label="Remove holiday"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="muted">No holidays listed yet.</p>
          )}
      </div>

      {modalOpen && (
        <Modal title="Request leave" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Employee</label>
              <input
                type="text"
                value={applicantName}
                readOnly
                disabled
                style={{ background: 'var(--bg)', color: 'var(--muted)' }}
              />
            </div>
            <div className="field">
              <label>Leave type</label>
              <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                <option value="Paid">Paid / Earned Leave</option>
                <option value="Casual">Casual Leave</option>
                <option value="Sick">Sick Leave</option>
                <option value="Unpaid">Unpaid Leave (LOP)</option>
              </select>
            </div>
            <div className="grid two">
              <div className="field">
                <label>Start date *</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="field">
                <label>End date</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            {startDate && (
              <p className="muted" style={{ marginTop: 0 }}>
                Calculated working days (excluding holidays): <b>{previewDays}</b>
              </p>
            )}
            <div className="field">
              <label>Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Add a short reason"
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn">
                Submit request
              </button>
            </div>
          </form>
        </Modal>
      )}

      {holidayModalOpen && (
        <Modal title="Add company holiday" onClose={() => setHolidayModalOpen(false)}>
          <form onSubmit={handleAddHoliday}>
            <div className="field">
              <label>Holiday name *</label>
              <input
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                placeholder="e.g. Independence Day"
              />
            </div>
            <div className="grid two">
              <div className="field">
                <label>Date *</label>
                <input
                  type="date"
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Type</label>
                <select value={holidayType} onChange={(e) => setHolidayType(e.target.value)}>
                  <option value="Public">Public</option>
                  <option value="National">National</option>
                  <option value="Regional">Regional</option>
                  <option value="Optional">Optional</option>
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setHolidayModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn">
                Save holiday
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
