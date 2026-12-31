import { useState } from 'react';
import { EMPLOYEE_STATUS_OPTIONS } from '../../../seed/admin.seed';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';

function statusClassKey(status) {
  if (status === 'Active') return 'active';
  if (status === 'On Leave') return 'on-leave';
  return 'inactive';
}

function statusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'On Leave') return 'orange';
  return 'red';
}

export default function EmployeeStatusModal({ employee, onConfirm, onClose }) {
  const [selectedStatus, setSelectedStatus] = useState(employee?.status || 'Active');
  const [note, setNote] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!employee) return null;

  const unchanged = selectedStatus === employee.status;

  async function handleConfirm() {
    setError('');
    setSubmitting(true);
    try {
      await onConfirm(employee.id, selectedStatus, note.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update employment status.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Change employment status" onClose={onClose}>
      <p className="muted" style={{ marginTop: -4, marginBottom: 14 }}>
        Updating status for <b>{employee.fullName}</b> ({employee.employeeCode}). Current status:{' '}
        <Pill tone={statusTone(employee.status)}>{employee.status}</Pill>
      </p>

      {!confirmStep ? (
        <>
          <div className="admin-status-options" role="radiogroup" aria-label="Select employment status">
            {EMPLOYEE_STATUS_OPTIONS.map((st) => {
              const isSelected = selectedStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`admin-status-option ${isSelected ? `selected ${statusClassKey(st)}` : ''}`}
                  onClick={() => setSelectedStatus(st)}
                >
                  {st}
                </button>
              );
            })}
          </div>

          <div className="field">
            <label htmlFor="statusNote">Reason / note (optional)</label>
            <textarea
              id="statusNote"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add an optional note for this status change"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              disabled={unchanged}
              onClick={() => setConfirmStep(true)}
            >
              Review change
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: '0 0 10px' }}>
            Please confirm changing <b>{employee.fullName}</b> from{' '}
            <Pill tone={statusTone(employee.status)}>{employee.status}</Pill> to{' '}
            <Pill tone={statusTone(selectedStatus)}>{selectedStatus}</Pill>.
          </p>
          {selectedStatus === 'Inactive' && (
            <p className="warn-text" style={{ margin: '0 0 10px' }}>
              Marking this employee as Inactive records a leaving date and restricts active roster count.
            </p>
          )}
          {error && (
            <p className="error-text" style={{ margin: '0 0 10px' }}>
              {error}
            </p>
          )}
          {note.trim() && (
            <p className="muted" style={{ margin: '0 0 10px', fontSize: 12 }}>
              Note: {note.trim()}
            </p>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => setConfirmStep(false)}
              disabled={submitting}
            >
              Back
            </button>
            <button
              type="button"
              className={`btn ${selectedStatus === 'Inactive' ? 'danger' : ''}`}
              onClick={handleConfirm}
              disabled={submitting}
            >
              {submitting ? 'Updating…' : `Confirm ${selectedStatus}`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
