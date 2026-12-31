import { useState } from 'react';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import DataTable from '../../../components/ui/DataTable';

export const EXPENSE_CATEGORIES = [
  'Infrastructure',
  'Operations',
  'Software',
  'Travel',
  'Office Supplies',
  'Marketing',
  'Training',
  'Legal',
  'Other',
];

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function ExpenseFormModal({ expense = null, projects = [], onSave, onClose }) {
  const isEdit = Boolean(expense);
  const [form, setForm] = useState({
    title: expense?.title || '',
    category: expense?.category || 'Operations',
    vendor: expense?.vendor || '',
    amount: expense?.amount ?? '',
    expenseDate: expense?.expenseDate || expense?.date || new Date().toISOString().slice(0, 10),
    projectId: expense?.projectId || '',
    description: expense?.description || '',
    documentRef: expense?.documentRef || '',
    status: expense?.status || 'Pending',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      setError('Expense title must be at least 2 characters.');
      return;
    }
    const amt = Number(form.amount);
    if (Number.isNaN(amt) || amt <= 0) {
      setError('Expense amount must be a positive number.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        vendor: form.vendor.trim(),
        description: form.description.trim(),
        documentRef: form.documentRef.trim(),
        amount: amt,
        projectId: form.projectId || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save expense.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit expense' : 'Record operating expense'} wide onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {error && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 10 }}>
            {error}
          </p>
        )}
        <div className="admin-form-grid">
          <div className="field admin-form-span-2">
            <label htmlFor="expTitle">Expense title *</label>
            <input
              id="expTitle"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Cloud Infrastructure & Hosting"
              disabled={submitting}
            />
          </div>
          <div className="field">
            <label htmlFor="expCategory">Category</label>
            <select
              id="expCategory"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              disabled={submitting}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="expVendor">Vendor</label>
            <input
              id="expVendor"
              value={form.vendor}
              onChange={(e) => setForm((p) => ({ ...p, vendor: e.target.value }))}
              placeholder="Vendor name"
              disabled={submitting}
            />
          </div>
          <div className="field">
            <label htmlFor="expAmount">Amount (INR) *</label>
            <input
              id="expAmount"
              type="number"
              min="1"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              disabled={submitting}
            />
          </div>
          <div className="field">
            <label htmlFor="expDate">Expense date *</label>
            <input
              id="expDate"
              type="date"
              value={form.expenseDate}
              onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
              disabled={submitting}
            />
          </div>
          <div className="field">
            <label htmlFor="expProject">Related project (optional)</label>
            <select
              id="expProject"
              value={form.projectId}
              onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
              disabled={submitting}
            >
              <option value="">General company expense</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.n}
                </option>
              ))}
            </select>
          </div>
          {!isEdit && (
            <div className="field">
              <label htmlFor="expStatus">Initial status</label>
              <select
                id="expStatus"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                disabled={submitting}
              >
                <option value="Draft">Draft</option>
                <option value="Pending">Pending approval</option>
              </select>
            </div>
          )}
          <div className="field admin-form-span-2">
            <label htmlFor="expDocRef">Supporting document ref (optional)</label>
            <input
              id="expDocRef"
              value={form.documentRef}
              onChange={(e) => setForm((p) => ({ ...p, documentRef: e.target.value }))}
              placeholder="Invoice # or document reference"
              disabled={submitting}
            />
          </div>
          <div className="field admin-form-span-2">
            <label htmlFor="expDesc">Description (optional)</label>
            <textarea
              id="expDesc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Brief justification or notes…"
              disabled={submitting}
            />
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PayrollRunCreateModal({ onCreate, onClose }) {
  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreate({ month: Number(month), year: Number(year), notes: notes.trim() });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create payroll run.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Create monthly payroll run" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {error && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 10 }}>
            {error}
          </p>
        )}
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="prMonth">Month</label>
            <select
              id="prMonth"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              disabled={submitting}
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="prYear">Year</label>
            <input
              id="prYear"
              type="number"
              min="2020"
              max="2100"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              disabled={submitting}
            />
          </div>
          <div className="field admin-form-span-2">
            <label htmlFor="prNotes">Notes (optional)</label>
            <input
              id="prNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Monthly run snapshot"
              disabled={submitting}
            />
          </div>
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          Duplicate payroll runs for the same month and year are blocked automatically.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create payroll run'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PayrollRunDetailModal({ run, onUpdateStatus, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!run) return null;

  const nextOptions =
    run.status === 'Draft'
      ? ['Processing', 'Cancelled']
      : run.status === 'Processing'
        ? ['Approved', 'Cancelled']
        : run.status === 'Approved'
          ? ['Completed']
          : [];

  async function handleTransition(nextStatus) {
    setError('');
    setBusy(true);
    try {
      await onUpdateStatus(run.id, nextStatus);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update payroll run status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Payroll run · ${run.monthLabel || run.month}`} wide onClose={onClose}>
      <div className="admin-summary-strip" style={{ marginTop: 0, marginBottom: 14 }}>
        <div className="admin-summary-box">
          <span>Employees</span>
          <b>{run.employeeCount ?? run.employees ?? 0}</b>
        </div>
        <div className="admin-summary-box">
          <span>Gross Total</span>
          <b>{formatINR(run.grossTotal)}</b>
        </div>
        <div className="admin-summary-box">
          <span>Deductions</span>
          <b className="orange">{formatINR(run.deductionsTotal)}</b>
        </div>
        <div className="admin-summary-box">
          <span>Net Total</span>
          <b className="green">{formatINR(run.netTotal)}</b>
        </div>
      </div>

      <p style={{ marginTop: 0, fontSize: 13 }}>
        Status: <Pill tone={run.status === 'Completed' || run.status === 'Paid' ? 'green' : run.status === 'Cancelled' ? 'red' : 'orange'}>{run.status}</Pill>
        {run.approvedByName ? ` · Approved by ${run.approvedByName}` : ''}
      </p>

      {Array.isArray(run.items) && run.items.length > 0 ? (
        <DataTable headers={['Emp ID', 'Employee', 'Dept', 'Days', 'Gross', 'Deductions', 'Net', 'Status']}>
          {run.items.map((item) => (
            <tr key={item.id}>
              <td>
                <span className="admin-emp-code">{item.employeeCode}</span>
              </td>
              <td><b>{item.employeeName}</b></td>
              <td>{item.department}</td>
              <td>{item.payableDays}</td>
              <td>{formatINR(item.grossSalary)}</td>
              <td>{formatINR(item.deductions)}</td>
              <td><b>{formatINR(item.netSalary)}</b></td>
              <td>
                <Pill tone={item.status === 'Paid' ? 'green' : item.status === 'Failed' ? 'red' : 'orange'}>
                  {item.status}
                </Pill>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <p className="muted">No employee breakdown items attached.</p>
      )}

      {error && (
        <p className="error-text" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}

      <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
          Close
        </button>
        {nextOptions.map((st) => (
          <button
            key={st}
            type="button"
            className={`btn ${st === 'Cancelled' ? 'danger' : ''}`}
            disabled={busy}
            onClick={() => handleTransition(st)}
          >
            Mark {st}
          </button>
        ))}
      </div>
    </Modal>
  );
}
