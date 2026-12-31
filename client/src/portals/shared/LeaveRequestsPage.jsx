import { useState } from 'react';
import { ROLES } from '../../config/roles';
import { TASK_ASSIGNEES } from '../../seed/user.seed';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import Modal from '../../components/ui/Modal';

export default function LeaveRequestsPage() {
  const { user, role } = useAuth();
  const { employees, leaves, submitLeave, updateLeaveStatus } = useWorkspace();
  const { showToast } = useToast();

  const assignableEmployees = employees.filter((e) => e.status !== 'Invited');
  const [modalOpen, setModalOpen] = useState(false);
  const [empName, setEmpName] = useState(user?.fullName || assignableEmployees[0]?.name || 'Teenu S');
  const [dates, setDates] = useState('');
  const [reason, setReason] = useState('');

  const visibleLeaves =
    role === ROLES.USER
      ? leaves.filter((l) => l.name === (user?.fullName || 'Teenu S'))
      : leaves;
  const pendingCount = leaves.filter((l) => l.status === 'Pending').length;

  function handleSubmit(e) {
    e.preventDefault();
    if (!dates.trim()) {
      showToast('Enter the leave date');
      return;
    }
    submitLeave({ name: empName, dates: dates.trim(), reason: reason.trim() || '—' });
    setDates('');
    setReason('');
    setModalOpen(false);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Leave requests</h1>
          <div className="muted">Employees request time off; managers and HR review and respond.</div>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>
          ＋ Request leave
        </button>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Requests</h2>
          <Pill tone="orange">{pendingCount} pending</Pill>
        </div>

        <DataTable headers={['Employee', 'Leave dates', 'Reason', 'Status', 'Action']}>
          {visibleLeaves.length ? (
            visibleLeaves.map((l) => {
              const tone =
                l.status === 'Approved' ? 'green' : l.status === 'Rejected' ? 'red' : 'orange';
              return (
                <tr key={l.id}>
                  <td>
                    <b>{l.name}</b>
                  </td>
                  <td>{l.dates}</td>
                  <td>{l.reason}</td>
                  <td>
                    <Pill tone={tone}>{l.status}</Pill>
                  </td>
                  <td>
                    {l.status === 'Pending' && role !== ROLES.USER ? (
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
              <td colSpan={5} className="muted">
                No leave requests found.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {modalOpen && (
        <Modal title="Request leave" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSubmit}>
            {role !== ROLES.USER && (
              <div className="field">
                <label>Employee</label>
                <select value={empName} onChange={(e) => setEmpName(e.target.value)}>
                  {(assignableEmployees.length
                    ? assignableEmployees.map((e) => e.name)
                    : TASK_ASSIGNEES
                  ).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Leave date(s)</label>
              <input
                value={dates}
                onChange={(e) => setDates(e.target.value)}
                placeholder="e.g. Jan 08 – Jan 09"
              />
            </div>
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
    </div>
  );
}
