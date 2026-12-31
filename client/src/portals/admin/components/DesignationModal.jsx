import { useMemo, useState } from 'react';
import {
  DESIGNATION_LEVEL_OPTIONS,
  formatDesignationCode,
} from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import DataTable from '../../../components/ui/DataTable';
import EmployeeAvatar from './EmployeeAvatar';

export default function DesignationModal({
  mode = 'create',
  designation = null,
  designations = [],
  departments = [],
  employees = [],
  persistenceLabel = 'Session only',
  onSave,
  onAssignEmployee,
  onClose,
}) {
  const isDetail = mode === 'detail' && Boolean(designation);
  const isEdit = mode === 'edit' && Boolean(designation);

  const suggestedCode = useMemo(() => {
    const maxId = designations.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0);
    return formatDesignationCode(maxId + 1);
  }, [designations]);

  const selectableDepartments = useMemo(() => {
    const active = departments.filter((d) => d.status === 'Active');
    if (
      isEdit &&
      designation?.department &&
      !active.some(
        (d) => String(d.name).toLowerCase() === String(designation.department).toLowerCase()
      )
    ) {
      return [...active, { id: 'current', name: designation.department, status: 'Inactive' }];
    }
    return active;
  }, [departments, isEdit, designation]);

  const [form, setForm] = useState({
    code: designation?.code || suggestedCode,
    name: designation?.name || '',
    description: designation?.description || '',
    department:
      designation?.department ||
      selectableDepartments[0]?.name ||
      'Engineering',
    level: designation?.level || 'Mid',
    minSalary: designation?.minSalary ?? 0,
    maxSalary: designation?.maxSalary ?? 0,
    status: designation?.status || 'Active',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const assignedEmployees = useMemo(() => {
    if (!designation) return [];
    return employees.filter(
      (e) =>
        String(e.designation || '').toLowerCase() === String(designation.name || '').toLowerCase() &&
        String(e.department || '').toLowerCase() === String(designation.department || '').toLowerCase()
    );
  }, [designation, employees]);

  const candidateEmployees = useMemo(() => {
    if (!designation) return [];
    return employees.filter(
      (e) =>
        e.status !== 'Inactive' &&
        !(
          String(e.designation || '').toLowerCase() === String(designation.name || '').toLowerCase() &&
          String(e.department || '').toLowerCase() === String(designation.department || '').toLowerCase()
        )
    );
  }, [designation, employees]);

  const otherActiveDesignations = useMemo(() => {
    if (!designation) return [];
    return designations.filter(
      (d) =>
        d.status === 'Active' &&
        d.id !== designation.id &&
        String(d.department || '').toLowerCase() === String(designation.department || '').toLowerCase()
    );
  }, [designations, designation]);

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
    const minSal = Number(form.minSalary);
    const maxSal = Number(form.maxSalary);

    if (!cleanCode) {
      next.code = 'Designation code is required.';
    } else if (
      designations.some(
        (d) => (!isEdit || d.id !== designation.id) && String(d.code).toUpperCase() === cleanCode
      )
    ) {
      next.code = `Designation code "${cleanCode}" is already taken.`;
    }

    if (!cleanName || cleanName.length < 2) {
      next.name = 'Designation name must be at least 2 characters.';
    } else if (
      designations.some(
        (d) =>
          (!isEdit || d.id !== designation.id) &&
          String(d.name).toLowerCase() === cleanName.toLowerCase() &&
          String(d.department).toLowerCase() === String(form.department).toLowerCase()
      )
    ) {
      next.name = `"${cleanName}" already exists in ${form.department}.`;
    }

    if (!form.department) {
      next.department = 'Select a valid department.';
    } else {
      const deptObj = departments.find(
        (d) => String(d.name).toLowerCase() === String(form.department).toLowerCase()
      );
      if (!deptObj) {
        next.department = 'Department does not exist.';
      } else if (
        deptObj.status !== 'Active' &&
        (!isEdit ||
          String(designation.department).toLowerCase() !== String(form.department).toLowerCase())
      ) {
        next.department = 'Inactive departments cannot be selected for new designations.';
      }
    }

    if (form.minSalary === '' || Number.isNaN(minSal) || minSal < 0) {
      next.minSalary = 'Minimum salary cannot be negative.';
    }
    if (form.maxSalary === '' || Number.isNaN(maxSal) || maxSal < 0) {
      next.maxSalary = 'Maximum salary cannot be negative.';
    } else if (!Number.isNaN(minSal) && maxSal < minSal) {
      next.maxSalary = 'Maximum salary must be greater than or equal to minimum salary.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const matchedDept = departments.find(
        (d) => String(d.name).toLowerCase() === String(form.department).toLowerCase()
      );
      await onSave({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim(),
        department: form.department,
        departmentId: matchedDept?.id ?? null,
        level: form.level,
        minSalary: Number(form.minSalary),
        maxSalary: Number(form.maxSalary),
        status: form.status,
      });
      onClose();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err.message || 'Could not save designation.',
      }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssign() {
    if (!assignEmpId || !designation || !onAssignEmployee) return;
    setAssignError('');
    setAssigning(true);
    try {
      await onAssignEmployee(Number(assignEmpId), designation.id);
      setAssignEmpId('');
    } catch (err) {
      setAssignError(err.message || 'Could not assign employee.');
    } finally {
      setAssigning(false);
    }
  }

  async function handleReassign(empId, targetDesigId) {
    if (!targetDesigId || !onAssignEmployee) return;
    setAssignError('');
    setAssigning(true);
    try {
      await onAssignEmployee(empId, Number(targetDesigId));
    } catch (err) {
      setAssignError(err.message || 'Could not reassign employee.');
    } finally {
      setAssigning(false);
    }
  }

  if (isDetail && designation) {
    return (
      <Modal title={`Designation · ${designation.name}`} wide onClose={onClose}>
        <div className="admin-leave-meta-box">
          <div className="admin-badge-row" style={{ marginBottom: 10 }}>
            <Pill tone="blue">{designation.code}</Pill>
            <Pill tone="blue">{designation.department}</Pill>
            <Pill tone="blue">{designation.level}</Pill>
            <Pill tone={designation.status === 'Active' ? 'green' : 'red'}>
              {designation.status}
            </Pill>
            <Pill tone={persistenceLabel === 'API / Database' ? 'green' : 'orange'}>
              {persistenceLabel}
            </Pill>
          </div>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>
            {designation.description || 'No description provided.'}
          </p>
          <div className="admin-summary-strip" style={{ marginTop: 0 }}>
            <div className="admin-summary-box">
              <span>Assigned employees</span>
              <b>{assignedEmployees.length}</b>
            </div>
            <div className="admin-summary-box">
              <span>Min salary</span>
              <b>{formatINR(designation.minSalary)}</b>
            </div>
            <div className="admin-summary-box">
              <span>Max salary</span>
              <b>{formatINR(designation.maxSalary)}</b>
            </div>
            <div className="admin-summary-box">
              <span>Created date</span>
              <b>{designation.createdAt || '—'}</b>
            </div>
          </div>
        </div>

        {designation.status === 'Active' && candidateEmployees.length > 0 && (
          <div className="admin-filter-bar" style={{ marginBottom: 12 }}>
            <div className="admin-filter-controls">
              <select
                aria-label="Select employee to assign"
                value={assignEmpId}
                onChange={(e) => setAssignEmpId(e.target.value)}
                disabled={assigning}
              >
                <option value="">Assign employee to {designation.name}…</option>
                {candidateEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode} · {emp.department} / {emp.designation})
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
          <DataTable headers={['Employee', 'Department', 'Status', 'Reassign']}>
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
                <td>{emp.department}</td>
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
                  {otherActiveDesignations.length ? (
                    <select
                      aria-label={`Reassign ${emp.fullName}`}
                      defaultValue=""
                      disabled={assigning}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleReassign(emp.id, e.target.value);
                          e.target.value = '';
                        }
                      }}
                    >
                      <option value="">Move to…</option>
                      {otherActiveDesignations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.level})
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
          <p className="muted">No employees are currently assigned to this designation.</p>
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
      title={isEdit ? `Edit designation · ${designation.code}` : 'Create designation'}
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
            <label htmlFor="desigCode">Designation code *</label>
            <input
              id="desigCode"
              value={form.code}
              onChange={(e) => updateField('code', e.target.value)}
              placeholder="e.g. DES-010"
              className={errors.code ? 'admin-input-error' : ''}
            />
            {errors.code && <span className="error-text">{errors.code}</span>}
          </div>

          <div className="field">
            <label htmlFor="desigName">Designation name *</label>
            <input
              id="desigName"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. QA Lead"
              className={errors.name ? 'admin-input-error' : ''}
            />
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          <div className="field">
            <label htmlFor="desigDept">Department *</label>
            <select
              id="desigDept"
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
              className={errors.department ? 'admin-input-error' : ''}
            >
              {selectableDepartments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                  {d.status !== 'Active' ? ' (Inactive)' : ''}
                </option>
              ))}
            </select>
            {errors.department && <span className="error-text">{errors.department}</span>}
          </div>

          <div className="field">
            <label htmlFor="desigLevel">Employment level / grade *</label>
            <select
              id="desigLevel"
              value={form.level}
              onChange={(e) => updateField('level', e.target.value)}
            >
              {DESIGNATION_LEVEL_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="desigMinSal">Minimum salary (INR) *</label>
            <input
              id="desigMinSal"
              type="number"
              min="0"
              step="1000"
              value={form.minSalary}
              onChange={(e) => updateField('minSalary', e.target.value)}
              className={errors.minSalary ? 'admin-input-error' : ''}
            />
            {errors.minSalary && <span className="error-text">{errors.minSalary}</span>}
          </div>

          <div className="field">
            <label htmlFor="desigMaxSal">Maximum salary (INR) *</label>
            <input
              id="desigMaxSal"
              type="number"
              min="0"
              step="1000"
              value={form.maxSalary}
              onChange={(e) => updateField('maxSalary', e.target.value)}
              className={errors.maxSalary ? 'admin-input-error' : ''}
            />
            {errors.maxSalary && <span className="error-text">{errors.maxSalary}</span>}
          </div>

          <div className="field">
            <label htmlFor="desigStatus">Status</label>
            <select
              id="desigStatus"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="field admin-form-span-2">
            <label htmlFor="desigDesc">Description</label>
            <textarea
              id="desigDesc"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Role responsibilities and expectations"
            />
          </div>
        </div>

        {isEdit &&
          (form.name.trim() !== designation.name ||
            form.department !== designation.department) &&
          assignedEmployees.length > 0 && (
            <p className="warn-text" style={{ margin: '0 0 8px' }}>
              Updating this designation&apos;s name or department will update{' '}
              {assignedEmployees.length} assigned employee record(s).
            </p>
          )}

        <p className="muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
          {persistenceLabel === 'API / Database'
            ? 'Changes are saved directly to PostgreSQL via Admin APIs.'
            : 'Running in Demo mode — designation metadata is saved for this browser session only.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create designation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
