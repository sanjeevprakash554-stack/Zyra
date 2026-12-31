import { useState } from 'react';
import {
  ADMIN_DEPARTMENTS_FALLBACK,
  EMPLOYEE_STATUS_OPTIONS,
  EMPLOYMENT_TYPES,
  formatEmployeeCode,
  GENDER_OPTIONS,
  WORK_LOCATIONS,
} from '../../../seed/admin.seed';
import { ROLE_LABELS } from '../../../config/roles';
import Modal from '../../../components/ui/Modal';
import EmployeeAvatar from './EmployeeAvatar';

export default function EmployeeFormModal({
  mode = 'add',
  employee = null,
  existingEmployees = [],
  departmentOptions = null,
  designationOptions = null,
  onSave,
  onClose,
}) {
  const isEdit = mode === 'edit' && Boolean(employee);

  const suggestedCode = (() => {
    const maxId = existingEmployees.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0);
    return formatEmployeeCode(maxId + 1);
  })();

  const departmentChoices = Array.from(
    new Set([
      ...(Array.isArray(departmentOptions) && departmentOptions.length
        ? departmentOptions
        : ADMIN_DEPARTMENTS_FALLBACK),
      // Always preserve an existing employee's current department (even if now Inactive)
      ...(employee?.department && employee.department !== 'Not provided'
        ? [employee.department]
        : []),
    ])
  );

  const [form, setForm] = useState({
    employeeCode: employee?.employeeCode || suggestedCode,
    fullName: employee?.fullName || '',
    avatarUrl: employee?.avatarUrl || '',
    email: employee?.email || '',
    phone: employee?.phone || '',
    gender: employee?.gender || 'Prefer not to say',
    dateOfBirth: employee?.dateOfBirth || '',
    address: employee?.address || '',
    emergencyContact: employee?.emergencyContact || '',
    department: employee?.department && employee.department !== 'Not provided'
      ? employee.department
      : 'Engineering',
    designation: employee?.designation && employee.designation !== 'Not provided'
      ? employee.designation
      : '',
    role: employee?.role || 'user',
    managerName: employee?.managerName || '',
    employmentType: employee?.employmentType || 'Full-time',
    workLocation: employee?.workLocation || 'Office',
    joiningDate: employee?.joiningDate || new Date().toISOString().slice(0, 10),
    monthlySalary: employee?.monthlySalary ?? '',
    status: employee?.status || 'Active',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const hasDesignationCatalog =
    Array.isArray(designationOptions) && designationOptions.length > 0;

  const compatibleDesignations = hasDesignationCatalog
    ? designationOptions.filter((d) => {
        const deptMatches =
          String(d.department || '').toLowerCase() === String(form.department || '').toLowerCase();
        if (!deptMatches) return false;
        if (d.status === 'Active') return true;
        // Preserve existing employee's current designation even if now Inactive
        return (
          isEdit &&
          String(employee?.designation || '').toLowerCase() === String(d.name || '').toLowerCase() &&
          String(employee?.department || '').toLowerCase() === String(form.department || '').toLowerCase()
        );
      })
    : [];

  const preserveCustomDesignation =
    hasDesignationCatalog &&
    isEdit &&
    employee?.designation &&
    employee.designation !== 'Not provided' &&
    String(employee.department || '').toLowerCase() === String(form.department || '').toLowerCase() &&
    !compatibleDesignations.some(
      (d) => String(d.name).toLowerCase() === String(employee.designation).toLowerCase()
    );

  function handleDepartmentChange(nextDept) {
    setForm((prev) => {
      let nextDesig = prev.designation;
      if (hasDesignationCatalog) {
        const allowed = designationOptions.some(
          (d) =>
            String(d.department || '').toLowerCase() === String(nextDept).toLowerCase() &&
            String(d.name || '').toLowerCase() === String(prev.designation || '').toLowerCase() &&
            (d.status === 'Active' ||
              (isEdit &&
                String(employee?.department || '').toLowerCase() === String(nextDept).toLowerCase() &&
                String(employee?.designation || '').toLowerCase() === String(d.name || '').toLowerCase()))
        );
        if (!allowed) {
          nextDesig = '';
        }
      }
      return { ...prev, department: nextDept, designation: nextDesig };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.department;
      if (hasDesignationCatalog) {
        delete next.designation;
      }
      return next;
    });
  }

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
    const cleanCode = form.employeeCode.trim().toUpperCase();
    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanDesignation = form.designation.trim();

    if (!cleanCode) {
      next.employeeCode = 'Employee ID is required.';
    } else if (
      existingEmployees.some(
        (e) =>
          (!isEdit || e.id !== employee.id) &&
          String(e.employeeCode || '').toUpperCase() === cleanCode
      )
    ) {
      next.employeeCode = `Employee ID "${cleanCode}" is already taken.`;
    }

    if (!cleanName || cleanName.length < 2) {
      next.fullName = 'Full name must be at least 2 characters.';
    }

    if (!cleanEmail) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      next.email = 'Enter a valid email address.';
    } else if (
      existingEmployees.some(
        (e) =>
          (!isEdit || e.id !== employee.id) &&
          String(e.email || '').toLowerCase() === cleanEmail
      )
    ) {
      next.email = `Email "${cleanEmail}" is already registered.`;
    }

    if (form.phone.trim() && !/^[+\d\s()-]{7,20}$/.test(form.phone.trim())) {
      next.phone = 'Enter a valid phone number.';
    }

    if (!form.department.trim()) {
      next.department = 'Department is required.';
    }

    if (!cleanDesignation) {
      next.designation = 'Designation is required.';
    }

    if (!form.joiningDate) {
      next.joiningDate = 'Joining date is required.';
    }

    if (form.monthlySalary !== '' && (Number.isNaN(Number(form.monthlySalary)) || Number(form.monthlySalary) < 0)) {
      next.monthlySalary = 'Salary must be a non-negative number.';
    }

    if (form.avatarUrl.trim() && !/^https?:\/\/.+|^data:image\/.+/.test(form.avatarUrl.trim())) {
      next.avatarUrl = 'Provide a valid image URL (or leave blank for initials).';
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
        ...form,
        employeeCode: form.employeeCode.trim().toUpperCase(),
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        designation: form.designation.trim(),
        managerName: form.managerName.trim(),
        address: form.address.trim(),
        emergencyContact: form.emergencyContact.trim(),
        avatarUrl: form.avatarUrl.trim(),
        monthlySalary: form.monthlySalary === '' ? 0 : Number(form.monthlySalary),
      });
      onClose();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err.message || 'Could not save employee record.',
      }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit employee · ${employee.employeeCode}` : 'Add new employee'}
      wide
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 12 }}>
            {errors.form}
          </p>
        )}

        <div className="admin-avatar-preview-row">
          <EmployeeAvatar
            name={form.fullName || 'New Employee'}
            src={!errors.avatarUrl ? form.avatarUrl.trim() : ''}
            size="lg"
          />
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 14 }}>
              {form.fullName || 'New Employee'}
            </b>
            <span className="muted" style={{ fontSize: 12 }}>
              {form.employeeCode || 'Auto ID'} · {form.designation || 'Designation'} ·{' '}
              {form.department}
            </span>
          </div>
        </div>

        <div className="admin-form-section-title">Personal information</div>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="empCode">Employee ID *</label>
            <input
              id="empCode"
              value={form.employeeCode}
              onChange={(e) => updateField('employeeCode', e.target.value)}
              placeholder="e.g. ZYR-006"
              className={errors.employeeCode ? 'admin-input-error' : ''}
            />
            {errors.employeeCode && <span className="error-text">{errors.employeeCode}</span>}
          </div>

          <div className="field">
            <label htmlFor="empName">Full name *</label>
            <input
              id="empName"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="e.g. Kavya Nair"
              className={errors.fullName ? 'admin-input-error' : ''}
            />
            {errors.fullName && <span className="error-text">{errors.fullName}</span>}
          </div>

          <div className="field">
            <label htmlFor="empGender">Gender</label>
            <select
              id="empGender"
              value={form.gender}
              onChange={(e) => updateField('gender', e.target.value)}
            >
              {GENDER_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="empDob">Date of birth</label>
            <input
              id="empDob"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => updateField('dateOfBirth', e.target.value)}
            />
          </div>

          <div className="field admin-form-span-2">
            <label htmlFor="empAvatar">Profile image URL (optional)</label>
            <input
              id="empAvatar"
              value={form.avatarUrl}
              onChange={(e) => updateField('avatarUrl', e.target.value)}
              placeholder="Leave blank to display initials avatar"
              className={errors.avatarUrl ? 'admin-input-error' : ''}
            />
            {errors.avatarUrl && <span className="error-text">{errors.avatarUrl}</span>}
          </div>
        </div>

        <div className="admin-form-section-title">Contact information</div>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="empEmail">Work email *</label>
            <input
              id="empEmail"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="name@company.com"
              className={errors.email ? 'admin-input-error' : ''}
            />
            {errors.email && <span className="error-text">{errors.email}</span>}
          </div>

          <div className="field">
            <label htmlFor="empPhone">Phone number</label>
            <input
              id="empPhone"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91 98400 00000"
              className={errors.phone ? 'admin-input-error' : ''}
            />
            {errors.phone && <span className="error-text">{errors.phone}</span>}
          </div>

          <div className="field">
            <label htmlFor="empAddress">Address</label>
            <input
              id="empAddress"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="City, State"
            />
          </div>

          <div className="field">
            <label htmlFor="empEmergency">Emergency contact</label>
            <input
              id="empEmergency"
              value={form.emergencyContact}
              onChange={(e) => updateField('emergencyContact', e.target.value)}
              placeholder="Contact name · phone"
            />
          </div>
        </div>

        <div className="admin-form-section-title">Professional &amp; employment information</div>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="empDept">Department *</label>
            <select
              id="empDept"
              value={form.department}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className={errors.department ? 'admin-input-error' : ''}
            >
              {departmentChoices.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            {errors.department && <span className="error-text">{errors.department}</span>}
          </div>

          <div className="field">
            <label htmlFor="empDesig">Designation *</label>
            {hasDesignationCatalog ? (
              <select
                id="empDesig"
                value={form.designation}
                onChange={(e) => updateField('designation', e.target.value)}
                className={errors.designation ? 'admin-input-error' : ''}
              >
                <option value="">
                  {compatibleDesignations.length || preserveCustomDesignation
                    ? `Select designation in ${form.department}…`
                    : `No active designations in ${form.department}`}
                </option>
                {compatibleDesignations.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                    {d.status !== 'Active' ? ' (Inactive)' : ''}
                  </option>
                ))}
                {preserveCustomDesignation && (
                  <option value={employee.designation}>
                    {employee.designation} (Current)
                  </option>
                )}
              </select>
            ) : (
              <input
                id="empDesig"
                value={form.designation}
                onChange={(e) => updateField('designation', e.target.value)}
                placeholder="e.g. Senior Software Engineer"
                className={errors.designation ? 'admin-input-error' : ''}
              />
            )}
            {errors.designation && <span className="error-text">{errors.designation}</span>}
          </div>

          <div className="field">
            <label htmlFor="empRole">Portal role</label>
            <select
              id="empRole"
              value={form.role}
              onChange={(e) => updateField('role', e.target.value)}
            >
              {Object.entries(ROLE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="empManager">Reporting manager</label>
            <input
              id="empManager"
              value={form.managerName}
              onChange={(e) => updateField('managerName', e.target.value)}
              placeholder="e.g. Priya M"
            />
          </div>

          <div className="field">
            <label htmlFor="empJoining">Joining date *</label>
            <input
              id="empJoining"
              type="date"
              value={form.joiningDate}
              onChange={(e) => updateField('joiningDate', e.target.value)}
              className={errors.joiningDate ? 'admin-input-error' : ''}
            />
            {errors.joiningDate && <span className="error-text">{errors.joiningDate}</span>}
          </div>

          <div className="field">
            <label htmlFor="empSalary">Monthly salary (INR)</label>
            <input
              id="empSalary"
              type="number"
              min="0"
              step="500"
              value={form.monthlySalary}
              onChange={(e) => updateField('monthlySalary', e.target.value)}
              placeholder="e.g. 45000"
              className={errors.monthlySalary ? 'admin-input-error' : ''}
            />
            {errors.monthlySalary && <span className="error-text">{errors.monthlySalary}</span>}
          </div>

          <div className="field">
            <label htmlFor="empType">Employment type</label>
            <select
              id="empType"
              value={form.employmentType}
              onChange={(e) => updateField('employmentType', e.target.value)}
            >
              {EMPLOYMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="empLocation">Work location</label>
            <select
              id="empLocation"
              value={form.workLocation}
              onChange={(e) => updateField('workLocation', e.target.value)}
            >
              {WORK_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="empStatus">Employment status</label>
            <select
              id="empStatus"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
            >
              {EMPLOYEE_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
