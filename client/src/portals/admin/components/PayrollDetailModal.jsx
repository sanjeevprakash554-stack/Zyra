import { useState } from 'react';
import { PAYROLL_STATUS_OPTIONS } from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import EmployeeAvatar from './EmployeeAvatar';

function getStatusTone(status) {
  if (status === 'Paid') return 'green';
  if (status === 'Failed') return 'red';
  return 'orange';
}

function getStatusClass(status) {
  if (status === 'Paid') return 'active';
  if (status === 'Failed') return 'inactive';
  return 'on-leave';
}

export default function PayrollDetailModal({ record, onUpdateStatus, onClose }) {
  const [status, setStatus] = useState(record?.status || 'Pending');
  const [note, setNote] = useState(record?.note || '');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!record) return null;

  const unchanged = status === record.status && note.trim() === (record.note || '');

  async function handleConfirm() {
    if (status === 'Failed' && !note.trim()) {
      setError('Please enter a failure reason before marking this payroll Failed.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onUpdateStatus(record.id, status, note.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update payroll status.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Employee salary breakdown" wide onClose={onClose}>
      <div className="admin-att-history-head">
        <div className="admin-att-history-profile">
          <EmployeeAvatar name={record.fullName} src={record.avatarUrl} size="lg" />
          <div>
            <h3>{record.fullName}</h3>
            <p>
              {record.employeeCode} · {record.department} · {record.designation}
            </p>
          </div>
        </div>
        <Pill tone={getStatusTone(record.status)}>{record.status}</Pill>
      </div>

      <div className="admin-detail-grid" style={{ marginBottom: 14 }}>
        <div className="admin-detail-card">
          <h4>Earnings</h4>
          <div className="admin-detail-row">
            <span>Monthly base salary</span>
            <b>{formatINR(record.baseSalary)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Payable days</span>
            <b>
              {record.payableDays} / {record.workingDays}
            </b>
          </div>
          <div className="admin-detail-row">
            <span>Prorated basic</span>
            <b>{formatINR(record.proratedBasic)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Allowances (HRA / Conv. 20%)</span>
            <b>{formatINR(record.allowances)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Gross salary</span>
            <b>{formatINR(record.grossSalary)}</b>
          </div>
        </div>

        <div className="admin-detail-card">
          <h4>Deductions &amp; Net Pay</h4>
          <div className="admin-detail-row">
            <span>Provident Fund (12%)</span>
            <b>{formatINR(record.pfDeduction)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Professional Tax</span>
            <b>{formatINR(record.profTax)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Total deductions</span>
            <b>{formatINR(record.deductions)}</b>
          </div>
          <div className="admin-detail-row">
            <span>Net payable salary</span>
            <b>{formatINR(record.netSalary)}</b>
          </div>
          {record.updatedAt && (
            <div className="admin-detail-row">
              <span>Last updated</span>
              <b>{record.updatedAt}</b>
            </div>
          )}
        </div>
      </div>

      {!confirmStep ? (
        <>
          <div className="admin-form-section-title">Update payroll processing status</div>
          <div className="admin-status-options">
            {PAYROLL_STATUS_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                className={`admin-status-option ${status === opt ? `selected ${getStatusClass(opt)}` : ''}`}
                onClick={() => setStatus(opt)}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="payrollNote">
              Processing remark {status === 'Failed' ? '* (failure reason required)' : '(optional)'}
            </label>
            <input
              id="payrollNote"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Bank batch ref or failure reason"
            />
          </div>

          {error && (
            <p className="error-text" style={{ margin: '0 0 10px' }}>
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn"
              disabled={unchanged}
              onClick={() => {
                if (status === 'Failed' && !note.trim()) {
                  setError('Please enter a failure reason before marking Failed.');
                  return;
                }
                setError('');
                setConfirmStep(true);
              }}
            >
              Review status update
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: '0 0 8px' }}>
            Confirm updating <b>{record.fullName}</b>&apos;s payroll status from{' '}
            <Pill tone={getStatusTone(record.status)}>{record.status}</Pill> to{' '}
            <Pill tone={getStatusTone(status)}>{status}</Pill>?
          </p>
          {note.trim() && (
            <p className="muted" style={{ margin: '0 0 10px', fontSize: 12 }}>
              Note: {note.trim()}
            </p>
          )}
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
              className={`btn ${status === 'Failed' ? 'danger' : ''}`}
              onClick={handleConfirm}
              disabled={submitting}
            >
              {submitting ? 'Updating…' : `Confirm ${status}`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
