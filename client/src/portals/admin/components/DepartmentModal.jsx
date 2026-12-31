import { useMemo, useState } from 'react';
import { formatDepartmentCode } from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import DataTable from '../../../components/ui/DataTable';
import EmployeeAvatar from './EmployeeAvatar';

export default function DepartmentModal({
  mode = 'create',
  department = null,
  departments = [],
  employees = [],
  persistenceLabel = 'Session only',
  onSave,
  onAssignEmployee,
  onClose,
}) {
  const isDetail = mode === 'detail' && Boolean(department);
  const isEdit = mode === 'edit' && Boolean(department);

  const suggestedCode = useMemo(() => {
    const maxId = departments.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0);
    return formatDepartmentCode(maxId + 1);
  }, [departments]);

  const [form, setForm] = useState({
    code: department?.code || suggestedCode,
    name: department?.name || '',
    headId: department?.headId ? String(department.headId) : '',
    description: department?.description || '',
    budget: department?.budget ?? 0,
    status: department?.status || 'Active',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const assignedEmployees = useMemo(() => {
    if (!department) return [];
    return employees.filter(
      (e) => String(e.department || '').toLowerCase() === String(department.name || '').toLowerCase()
    );
  }, [department, employees]);

  const unassignedCandidates = useMemo(() => {
    if (!department) return [];
    return employees.filter(
      (e) =>
        e.status !== 'Inactive' &&
        String(e.department || '').toLowerCase() !== String(department.name || '').toLowerCase()
    );
  }, [department, employees]);

  const otherActiveDepts = useMemo(
    () =>
      departments.filter(
        (d) => d.status === 'Active' && (!department || d.id !== department.id)
      ),
    [departments, department]
  );

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validate() {
    const next = {};
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const budgetVal = Number(form.budget);

    if (!cleanCode) {
      next.code = 'Department code is required.';
    } else if (
      departments.some(
        (d) => (!isEdit || d.id !== department.id) && String(d.code).toUpperCase() === cleanCode
      )
    ) {
      next.code = `Department code "${cleanCode}" is already taken.`;
    }

    if (!cleanName || cleanName.length < 2) {
      next.name = 'Department name must be at least 2 characters.';
    } else if (
      departments.some(
        (d) =>
          (!isEdit || d.id !== department.id) &&
          String(d.name).toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      next.name = `Department "${cleanName}" already exists.`;
    }

    if (form.budget !== '' && (Number.isNaN(budgetVal) || budgetVal < 0)) {
      next.budget = 'Budget must be a non-negative number.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSave({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        headId: form.headId ? Number(form.headId) : null,
        description: form.description.trim(),
        budget: form.budget === '' ? 0 : Number(form.budget),
        status: form.status,
      });
      onClose();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err.message || 'Could not save department.',
      }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssign() {
    if (!assignEmpId || !department || !onAssignEmployee) return;
    setAssignError('');
    setAssigning(true);
    try {
      await onAssignEmployee(Number(assignEmpId), department.name);
      setAssignEmpId('');
    } catch (err) {
      setAssignError(err.message || 'Could not assign employee.');
    } finally {
      setAssigning(false);
    }
  }

  async function handleMoveEmployee(empId, targetDeptName) {
    if (!targetDeptName || !onAssignEmployee) return;
    setAssignError('');
    setAssigning(true);
    try {
      await onAssignEmployee(empId, targetDeptName);
    } catch (err) {
      setAssignError(err.message || 'Could not reassign employee.');
    } finally {
      setAssigning(false);
    }
  }

  if (isDetail && department) {
    return (
      <Modal title={`Department · ${department.name}`} wide onClose={onClose}>
        <div className="admin-leave-meta-box">
          <div className="admin-badge-row" style={{ marginBottom: 10 }}>
            <Pill tone="blue">{department.code}</Pill>
            <Pill tone={department.status === 'Active' ? 'green' : 'red'}>
              {department.status}
            </Pill>
            <Pill tone={persistenceLabel === 'API / Database' ? 'green' : 'orange'}>
              {persistenceLabel}
            </Pill>
          </div>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>
            {department.description || 'No description provided.'}
          </p>
          <div className="admin-summary-strip" style={{ marginTop: 0 }}>
            <div className="admin-summary-box">
              <span>Department head</span>
              <b>{department.headName || 'Unassigned'}</b>
            </div>
            <div className="admin-summary-box">
              <span>Employees</span>
              <b>
                {assignedEmployees.length} ({department.share}%)
              </b>
            </div>
            <div className="admin-summary-box">
              <span>Avg attendance</span>
              <b className="green">{department.avgAttendance}%</b>
            </div>
            <div className="admin-summary-box">
              <span>Annual budget</span>
              <b>{formatINR(department.budget)}</b>
            </div>
          </div>
        </div>

        {/* Assign Employee Control */}
        {department.status === 'Active' && unassignedCandidates.length > 0 && (
          <div className="admin-filter-bar" style={{ marginBottom: 12 }}>
            <div className="admin-filter-controls">
              <select
                aria-label="Select employee to assign"
                value={assignEmpId}
                onChange={(e) => setAssignEmpId(e.target.value)}
                disabled={assigning}
              >
                <option value="">Assign employee to {department.name}…</option>
                {unassignedCandidates.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode} · {emp.department})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn small"
                disabled={!assignEmpId || assigning}
                onClick={handleAssign}
              >
                {assigning ? 'Assigning…' : 'Assign'}
              </button>
            </div>
          </div>
        )}

        {assignError && (
          <p className="error-text" style={{ margin: '0 0 10px' }}>
            {assignError}
          </p>
        )}

        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>
          Assigned employees ({assignedEmployees.length})
        </h3>
        {assignedEmployees.length ? (
          <DataTable headers={['Employee', 'Designation', 'Status', 'Reassign']}>
            {assignedEmployees.map((emp) => (
              <tr key={emp.id}>
                <td>
                  <div className="person">
                    <EmployeeAvatar name={emp.fullName} src={emp.avatarUrl} size="sm" />
                    <div>
                      <b>{emp.fullName}</b>
                      <span className="admin-emp-sub">{emp.employeeCode}</span>
                    </div>
                  </div>
                </td>
                <td>{emp.designation}</td>
                <td>
                  <Pill
                    tone={
                      emp.status === 'Active'
                        ? 'green'
                        : emp.status === 'On Leave'
                          ? 'orange'
                          : 'red'
                    }
                  >
                    {emp.status}
                  </Pill>
                </td>
                <td>
                  {otherActiveDepts.length ? (
                    <select
                      aria-label={`Reassign ${emp.fullName}`}
                      defaultValue=""
                      disabled={assigning}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleMoveEmployee(emp.id, e.target.value);
                          e.target.value = '';
                        }
                      }}
                    >
                      <option value="">Move to…</option>
                      {otherActiveDepts.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <p className="muted">No employees are currently assigned to this department.</p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={isEdit ? `Edit department · ${department.code}` : 'Create department'}
      wide
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 12 }}>
            {errors.form}
          </p>
        )}

        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="deptCode">Department code *</label>
            <input
              id="deptCode"
              value={form.code}
              onChange={(e) => updateField('code', e.target.value)}
              placeholder="e.g. DEP-009"
              className={errors.code ? 'admin-input-error' : ''}
            />
            {errors.code && <span className="error-text">{errors.code}</span>}
          </div>

          <div className="field">
            <label htmlFor="deptName">Department name *</label>
            <input
              id="deptName"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Product Design"
              className={errors.name ? 'admin-input-error' : ''}
            />
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          <div className="field">
            <label htmlFor="deptHead">Department head</label>
            <select
              id="deptHead"
              value={form.headId}
              onChange={(e) => updateField('headId', e.target.value)}
            >
              <option value="">Unassigned</option>
              {employees
                .filter((e) => e.status !== 'Inactive')
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode} · {emp.designation})
                  </option>
                ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="deptBudget">Annual budget (INR)</label>
            <input
              id="deptBudget"
              type="number"
              min="0"
              step="1000"
              value={form.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              className={errors.budget ? 'admin-input-error' : ''}
            />
            {errors.budget && <span className="error-text">{errors.budget}</span>}
          </div>

          <div className="field">
            <label htmlFor="deptStatus">Status</label>
            <select
              id="deptStatus"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="field admin-form-span-2">
            <label htmlFor="deptDesc">Description</label>
            <textarea
              id="deptDesc"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Brief overview of department responsibilities"
            />
          </div>
        </div>

        {isEdit && form.name.trim() !== department.name && assignedEmployees.length > 0 && (
          <p className="warn-text" style={{ margin: '0 0 8px' }}>
            Renaming this department will update {assignedEmployees.length} assigned employee
            record(s).
          </p>
        )}

        <p className="muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
          {persistenceLabel === 'API / Database'
            ? 'Changes are saved directly to PostgreSQL via Admin APIs.'
            : 'Running in Demo mode — department metadata is saved for this browser session only.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create department'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
