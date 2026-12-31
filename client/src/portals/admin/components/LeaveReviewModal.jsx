import { useState } from 'react';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import EmployeeAvatar from './EmployeeAvatar';

function getStatusTone(status) {
  if (status === 'Approved') return 'green';
  if (status === 'Rejected') return 'red';
  return 'orange';
}

export default function LeaveReviewModal({
  leave,
  balance = null,
  initialAction = 'Approved',
  onConfirm,
  onClose,
}) {
  const [action, setAction] = useState(
    initialAction === 'Rejected' ? 'Rejected' : 'Approved'
  );
  const [remark, setRemark] = useState(leave?.remark || '');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!leave) return null;

  const isReadOnly = leave.status !== 'Pending';
  const exceedsBalance =
    balance && action === 'Approved' && Number(leave.days) > Number(balance.remaining);

  function handleNext() {
    if (action === 'Rejected' && !remark.trim()) {
      setError('Please add a brief remark explaining the rejection.');
      return;
    }
    setError('');
    setConfirmStep(true);
  }

  async function handleConfirm() {
    setError('');
    setSubmitting(true);
    try {
      await onConfirm(leave.id, action, remark.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update leave request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={isReadOnly ? 'Leave request details' : 'Review leave request'} onClose={onClose}>
      <div className="admin-att-history-head">
        <div className="admin-att-history-profile">
          <EmployeeAvatar name={leave.employeeName || leave.name} src={leave.avatarUrl} size="lg" />
          <div>
            <h3>{leave.employeeName || leave.name}</h3>
            <p>
              {leave.employeeCode} · {leave.department} · {leave.leaveType}
            </p>
          </div>
        </div>
        <Pill tone={getStatusTone(leave.status)}>{leave.status}</Pill>
      </div>

      <div className="admin-leave-meta-box">
        <div className="admin-detail-row">
          <span>Dates</span>
          <b>{leave.dates}</b>
        </div>
        <div className="admin-detail-row">
          <span>Duration</span>
          <b>
            {leave.days} {leave.days === 1 ? 'day' : 'days'}
          </b>
        </div>
        <div className="admin-detail-row">
          <span>Reason</span>
          <b>{leave.reason}</b>
        </div>
        <div className="admin-detail-row">
          <span>Applied on</span>
          <b>{leave.appliedAt || '—'}</b>
        </div>
        {balance && (
          <div className="admin-detail-row">
            <span>Remaining balance</span>
            <b>
              {balance.remaining} / {balance.quota} days
            </b>
          </div>
        )}
        {leave.reviewedBy && (
          <div className="admin-detail-row">
            <span>Reviewed by</span>
            <b>
              {leave.reviewedBy}
              {leave.reviewedAt ? ` · ${leave.reviewedAt}` : ''}
            </b>
          </div>
        )}
        {isReadOnly && leave.remark && (
          <div className="admin-detail-row">
            <span>Admin remark</span>
            <b>{leave.remark}</b>
          </div>
        )}
      </div>

      {isReadOnly ? (
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Close
          </button>
        </div>
      ) : !confirmStep ? (
        <>
          <div className="admin-status-options" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <button
              type="button"
              className={`admin-status-option ${action === 'Approved' ? 'selected active' : ''}`}
              onClick={() => {
                setAction('Approved');
                setError('');
              }}
            >
              Approve request
            </button>
            <button
              type="button"
              className={`admin-status-option ${action === 'Rejected' ? 'selected inactive' : ''}`}
              onClick={() => {
                setAction('Rejected');
                setError('');
              }}
            >
              Reject request
            </button>
          </div>

          {exceedsBalance && (
            <p className="warn-text" style={{ margin: '0 0 10px' }}>
              Warning: Approving {leave.days} day(s) exceeds the employee&apos;s remaining balance of{' '}
              {balance.remaining} day(s).
            </p>
          )}

          <div className="field">
            <label htmlFor="leaveRemark">
              Remarks {action === 'Rejected' ? '*' : '(optional)'}
            </label>
            <textarea
              id="leaveRemark"
              value={remark}
              onChange={(e) => {
                setRemark(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                action === 'Rejected'
                  ? 'Explain why this leave request cannot be approved'
                  : 'Add an optional note for the employee and HR'
              }
            />
          </div>

          {error && (
            <p className="error-text" style={{ margin: '0 0 10px' }}>
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${action === 'Rejected' ? 'danger' : ''}`}
              onClick={handleNext}
            >
              Review decision
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: '0 0 8px' }}>
            Confirm marking <b>{leave.employeeName || leave.name}</b>&apos;s leave request (
            {leave.dates}) as <Pill tone={getStatusTone(action)}>{action}</Pill>?
          </p>
          {remark.trim() && (
            <p className="muted" style={{ margin: '0 0 10px', fontSize: 12 }}>
              Remark: {remark.trim()}
            </p>
          )}
          <p className="muted" style={{ margin: '0 0 10px', fontSize: 12 }}>
            This decision syncs immediately with the HR and Employee portals and records an audit entry.
          </p>
          {error && (
            <p className="error-text" style={{ margin: '0 0 10px' }}>
              {error}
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
              className={`btn ${action === 'Rejected' ? 'danger' : ''}`}
              onClick={handleConfirm}
              disabled={submitting}
            >
              {submitting ? 'Saving…' : `Confirm ${action}`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
