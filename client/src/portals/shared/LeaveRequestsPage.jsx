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

  const ownBalance =
    leaveBalances.find((b) =>
      user?.id && b.userId ? b.userId === user.id : b.fullName === applicantName
    ) || leaveBalances[0];

  const [selectedBalanceUser, setSelectedBalanceUser] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [inspectEmployee, setInspectEmployee] = useState(null);

  const [leaveType, setLeaveType] = useState('Paid');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState('Public');

  const activeBalance =
    (canReviewLeaves && selectedBalanceUser
      ? leaveBalances.find(
          (b) => String(b.userId) === String(selectedBalanceUser) || b.fullName === selectedBalanceUser
        )
      : null) || ownBalance;

  const baseLeaves =
    role === ROLES.USER
      ? leaves.filter((l) => (user?.id && l.userId ? l.userId === user.id : l.name === applicantName))
      : leaves;

  const visibleLeaves = baseLeaves.filter((l) => {
    if (typeFilter !== 'All' && (l.leaveType || 'Paid') !== typeFilter) return false;
    if (employeeFilter !== 'All' && l.name !== employeeFilter) return false;
    return true;
  });

  const pendingCount = visibleLeaves.filter((l) => l.status === 'Pending').length;

  const holidayDates = holidays.map((h) => h.holidayDate);
  const previewDays = startDate
    ? calculateRangeLeaveDays(startDate, endDate || startDate, holidayDates)
    : 0;

  function toggleTypeFilter(nextType) {
    setTypeFilter((prev) => (prev === nextType ? 'All' : nextType));
  }

  function handleSelectEmployeeBalance(bal) {
    setSelectedBalanceUser(bal.fullName);
    setInspectEmployee(bal);
  }

  function openLeaveModalWithType(defaultType) {
    if (defaultType && defaultType !== 'All') setLeaveType(defaultType);
    setModalOpen(true);
  }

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

  const inspectedBalance = inspectEmployee
    ? leaveBalances.find(
        (b) => b.fullName === inspectEmployee.fullName || b.userId === inspectEmployee.userId
      ) || inspectEmployee
    : null;

  const inspectedLeaves = inspectedBalance
    ? leaves.filter(
        (l) =>
          l.name === inspectedBalance.fullName ||
          (inspectedBalance.userId && l.userId === inspectedBalance.userId)
      )
    : [];

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Leave &amp; holidays</h1>
          <div className="muted">
            Click any balance card to filter requests; balances auto-sync when leaves are approved.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {canReviewLeaves && leaveBalances.length > 0 && (
            <select
              aria-label="Viewing leave balance for"
              value={activeBalance?.fullName || ''}
              onChange={(e) => setSelectedBalanceUser(e.target.value)}
              style={{
                border: '1px solid var(--line)',
                background: 'var(--panel)',
                borderRadius: 'var(--radius-sm)',
                padding: '9px 12px',
              }}
            >
              {leaveBalances.map((b) => (
                <option key={b.userId || b.fullName} value={b.fullName}>
                  {b.fullName === applicantName ? `${b.fullName} (You)` : b.fullName}
                </option>
              ))}
            </select>
          )}
          {role !== ROLES.USER && (
            <button className="btn secondary" onClick={() => setHolidayModalOpen(true)}>
              ＋ Add holiday
            </button>
          )}
          <button
            className="btn"
            onClick={() => openLeaveModalWithType(typeFilter !== 'All' ? typeFilter : 'Paid')}
          >
            ＋ Request leave
          </button>
        </div>
      </div>

      {activeBalance && (
        <div className="grid stats">
          <StatCard
            label={`${canReviewLeaves ? `${activeBalance.fullName} · ` : ''}Paid leave`}
            value={`${activeBalance.paid.remaining} / ${activeBalance.paid.quota}`}
            note={`${activeBalance.paid.used} days used · Click to filter`}
            icon={<CalendarIcon size={17} />}
            active={typeFilter === 'Paid'}
            onClick={() => toggleTypeFilter('Paid')}
          />
          <StatCard
            label={`${canReviewLeaves ? `${activeBalance.fullName} · ` : ''}Casual leave`}
            value={`${activeBalance.casual.remaining} / ${activeBalance.casual.quota}`}
            note={`${activeBalance.casual.used} days used · Click to filter`}
            icon={<CalendarIcon size={17} />}
            active={typeFilter === 'Casual'}
            onClick={() => toggleTypeFilter('Casual')}
          />
          <StatCard
            label={`${canReviewLeaves ? `${activeBalance.fullName} · ` : ''}Sick leave`}
            value={`${activeBalance.sick.remaining} / ${activeBalance.sick.quota}`}
            note={`${activeBalance.sick.used} days used · Click to filter`}
            icon={<CalendarIcon size={17} />}
            active={typeFilter === 'Sick'}
            onClick={() => toggleTypeFilter('Sick')}
          />
          <StatCard
            label="Upcoming holidays"
            value={holidays.length}
            note="Excluded from leave days"
            icon={<CalendarIcon size={17} />}
            onClick={() => {
              document.getElementById('holiday-list-card')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />
        </div>
      )}

      {canReviewLeaves && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="section-head">
            <div>
              <h2>Employee leave balances</h2>
              <div className="muted" style={{ fontSize: 12 }}>
                Click any employee to inspect their leave history and approve/reject with live balance sync.
              </div>
            </div>
            <Pill tone="green">Auto-synced</Pill>
          </div>

          <DataTable
            headers={['Employee', 'Paid (Rem / Quota)', 'Casual (Rem / Quota)', 'Sick (Rem / Quota)', 'Unpaid Used', 'Pending', 'Action']}
          >
            {leaveBalances.map((b) => {
              const empPending = leaves.filter(
                (l) => l.status === 'Pending' && (l.name === b.fullName || (b.userId && l.userId === b.userId))
              ).length;
              const isSelected = activeBalance?.fullName === b.fullName;

              return (
                <tr
                  key={b.userId || b.fullName}
                  className="clickable-row"
                  onClick={() => handleSelectEmployeeBalance(b)}
                  style={isSelected ? { background: 'var(--brand-soft)' } : undefined}
                >
                  <td>
                    <b>{b.fullName}</b>
                    {b.fullName === applicantName && (
                      <span className="muted" style={{ fontSize: 12 }}> (You)</span>
                    )}
                  </td>
                  <td>
                    <b>{b.paid.remaining}</b> / {b.paid.quota}{' '}
                    <span className="muted" style={{ fontSize: 12 }}>({b.paid.used} used)</span>
                  </td>
                  <td>
                    <b>{b.casual.remaining}</b> / {b.casual.quota}{' '}
                    <span className="muted" style={{ fontSize: 12 }}>({b.casual.used} used)</span>
                  </td>
                  <td>
                    <b>{b.sick.remaining}</b> / {b.sick.quota}{' '}
                    <span className="muted" style={{ fontSize: 12 }}>({b.sick.used} used)</span>
                  </td>
                  <td>{b.unpaidUsed || 0}</td>
                  <td>
                    {empPending > 0 ? (
                      <Pill tone="orange">{empPending} pending</Pill>
                    ) : (
                      <span className="muted">0</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn small soft"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectEmployeeBalance(b);
                      }}
                    >
                      View details
                    </button>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2>Leave requests</h2>
            {typeFilter !== 'All' && (
              <button
                type="button"
                className="btn small soft"
                onClick={() => setTypeFilter('All')}
              >
                Type: {typeFilter} ×
              </button>
            )}
            {employeeFilter !== 'All' && (
              <button
                type="button"
                className="btn small soft"
                onClick={() => setEmployeeFilter('All')}
              >
                Employee: {employeeFilter} ×
              </button>
            )}
          </div>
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
              const matchedBalance = leaveBalances.find((b) => b.fullName === l.name);
              return (
                <tr key={l.id}>
                  <td>
                    {matchedBalance && canReviewLeaves ? (
                      <button
                        type="button"
                        className="link-btn"
                        style={{ fontSize: 13 }}
                        onClick={() => handleSelectEmployeeBalance(matchedBalance)}
                      >
                        {l.name}
                      </button>
                    ) : (
                      <b>{l.name}</b>
                    )}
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

      <div className="card" id="holiday-list-card">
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

      {inspectedBalance && (
        <Modal
          title={`${inspectedBalance.fullName} · Leave Balance & Requests`}
          onClose={() => setInspectEmployee(null)}
          wide
        >
          <div className="att-summary-grid">
            <div className="att-tile">
              <span className="att-tile-label">Paid Leave</span>
              <span className="att-tile-value">
                {inspectedBalance.paid.remaining} / {inspectedBalance.paid.quota}
              </span>
              <span className="att-tile-note">{inspectedBalance.paid.used} days used</span>
            </div>
            <div className="att-tile">
              <span className="att-tile-label">Casual Leave</span>
              <span className="att-tile-value">
                {inspectedBalance.casual.remaining} / {inspectedBalance.casual.quota}
              </span>
              <span className="att-tile-note">{inspectedBalance.casual.used} days used</span>
            </div>
            <div className="att-tile">
              <span className="att-tile-label">Sick Leave</span>
              <span className="att-tile-value">
                {inspectedBalance.sick.remaining} / {inspectedBalance.sick.quota}
              </span>
              <span className="att-tile-note">{inspectedBalance.sick.used} days used</span>
            </div>
            <div className="att-tile">
              <span className="att-tile-label">Unpaid (LOP)</span>
              <span className="att-tile-value">{inspectedBalance.unpaidUsed || 0}</span>
              <span className="att-tile-note">Approved unpaid days</span>
            </div>
          </div>

          <DataTable headers={['Type', 'Dates', 'Days', 'Reason', 'Status', 'Action']}>
            {inspectedLeaves.length ? (
              inspectedLeaves.map((l) => {
                const tone =
                  l.status === 'Approved' ? 'green' : l.status === 'Rejected' ? 'red' : 'orange';
                return (
                  <tr key={l.id}>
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
                <td colSpan={6} className="muted">
                  No leave requests recorded for {inspectedBalance.fullName}.
                </td>
              </tr>
            )}
          </DataTable>

          <div className="modal-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                setEmployeeFilter(inspectedBalance.fullName);
                setInspectEmployee(null);
              }}
            >
              Filter table by {inspectedBalance.fullName}
            </button>
            <button type="button" className="btn" onClick={() => setInspectEmployee(null)}>
              Done
            </button>
          </div>
        </Modal>
      )}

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
