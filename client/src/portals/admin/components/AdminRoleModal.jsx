import { useMemo, useState } from 'react';
import {
  formatRoleCode,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  PERMISSION_PRESETS,
  SYSTEM_ROLE_OPTIONS,
} from '../../../seed/admin.seed';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import DataTable from '../../../components/ui/DataTable';
import EmployeeAvatar from './EmployeeAvatar';

function clonePermissions(perms = {}) {
  const out = {};
  PERMISSION_MODULES.forEach((mod) => {
    out[mod] = Array.isArray(perms[mod]) ? [...perms[mod]] : [];
  });
  return out;
}

export default function AdminRoleModal({
  mode = 'create',
  role = null,
  roles = [],
  users = [],
  persistenceLabel = 'Session only',
  onSave,
  onAssignUser,
  onClose,
}) {
  const isDetail = mode === 'detail' && Boolean(role);
  const isEdit = mode === 'edit' && Boolean(role);

  const suggestedCode = useMemo(() => {
    const maxId = roles.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0);
    return formatRoleCode(maxId + 1);
  }, [roles]);

  const [form, setForm] = useState({
    code: role?.code || suggestedCode,
    name: role?.name || '',
    systemRole: role?.systemRole || 'user',
    description: role?.description || '',
    status: role?.status || 'Active',
    permissions: clonePermissions(role?.permissions || PERMISSION_PRESETS['read-only']),
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const assignedUsers = useMemo(() => {
    if (!role) return [];
    return users.filter((u) => u.customRoleId === role.id);
  }, [role, users]);

  const candidateUsers = useMemo(() => {
    if (!role) return [];
    return users.filter((u) => u.customRoleId !== role.id && u.accessStatus === 'Active');
  }, [role, users]);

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

  function togglePermission(mod, action) {
    setForm((prev) => {
      const current = prev.permissions[mod] || [];
      const nextActions = current.includes(action)
        ? current.filter((a) => a !== action)
        : [...current, action];
      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [mod]: nextActions,
        },
      };
    });
  }

  function applyPreset(presetKey) {
    setForm((prev) => ({
      ...prev,
      permissions: clonePermissions(PERMISSION_PRESETS[presetKey]),
    }));
  }

  function validate() {
    const next = {};
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();

    if (!cleanCode) {
      next.code = 'Role code is required.';
    } else if (
      roles.some((r) => (!isEdit || r.id !== role.id) && String(r.code).toUpperCase() === cleanCode)
    ) {
      next.code = `Role code "${cleanCode}" already exists.`;
    }

    if (!cleanName || cleanName.length < 2) {
      next.name = 'Role name must be at least 2 characters.';
    } else if (
      roles.some(
        (r) => (!isEdit || r.id !== role.id) && String(r.name).toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      next.name = `Role "${cleanName}" already exists.`;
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
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
      });
      onClose();
    } catch (err) {
      setErrors((prev) => ({ ...prev, form: err.message || 'Could not save role.' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssign() {
    if (!assignUserId || !role || !onAssignUser) return;
    setAssignError('');
    setAssigning(true);
    try {
      await onAssignUser(Number(assignUserId), role.id);
      setAssignUserId('');
    } catch (err) {
      setAssignError(err.message || 'Could not assign role to user.');
    } finally {
      setAssigning(false);
    }
  }

  if (isDetail && role) {
    return (
      <Modal title={`Role · ${role.name}`} wide onClose={onClose}>
        <div className="admin-leave-meta-box">
          <div className="admin-badge-row" style={{ marginBottom: 8 }}>
            <Pill tone="blue">{role.code}</Pill>
            <Pill tone="blue">Backend RBAC: {role.systemRole}</Pill>
            <Pill tone={role.status === 'Active' ? 'green' : 'red'}>{role.status}</Pill>
            {role.isSystem && <Pill tone="orange">Core role</Pill>}
            <Pill tone={persistenceLabel === 'API / Database' ? 'green' : 'orange'}>
              {persistenceLabel}
            </Pill>
          </div>
          <p className="muted" style={{ margin: '0 0 8px', fontSize: 13 }}>
            {role.description || 'No description provided.'}
          </p>
          <div className="admin-detail-row">
            <span>Assigned users</span>
            <b>{assignedUsers.length}</b>
          </div>
          <div className="admin-detail-row">
            <span>Permission summary</span>
            <b>
              {role.totalPermCount} actions across {role.moduleCount} viewable modules
            </b>
          </div>
        </div>

        {role.status === 'Active' && candidateUsers.length > 0 && (
          <div className="admin-filter-bar" style={{ marginBottom: 12 }}>
            <div className="admin-filter-controls">
              <select
                aria-label="Select user to assign role"
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                disabled={assigning}
              >
                <option value="">Assign active user to {role.name}…</option>
                {candidateUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.employeeCode} · {u.customRoleName})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn small"
                disabled={!assignUserId || assigning}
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
          Assigned users ({assignedUsers.length})
        </h3>
        {assignedUsers.length ? (
          <DataTable headers={['User', 'Department', 'Designation', 'Status']}>
            {assignedUsers.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="person">
                    <EmployeeAvatar name={u.fullName} src={u.avatarUrl} size="sm" />
                    <div>
                      <b>{u.fullName}</b>
                      <span className="admin-emp-sub">{u.email}</span>
                    </div>
                  </div>
                </td>
                <td>{u.department}</td>
                <td>{u.designation}</td>
                <td>
                  <Pill tone={u.accessStatus === 'Active' ? 'green' : 'red'}>
                    {u.accessStatus}
                  </Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <p className="muted">No users currently assigned to this role.</p>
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
      title={isEdit ? `Edit role · ${role.code}` : 'Create custom role'}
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
            <label htmlFor="roleCode">Role code *</label>
            <input
              id="roleCode"
              value={form.code}
              onChange={(e) => updateField('code', e.target.value)}
              className={errors.code ? 'admin-input-error' : ''}
            />
            {errors.code && <span className="error-text">{errors.code}</span>}
          </div>

          <div className="field">
            <label htmlFor="roleName">Role name *</label>
            <input
              id="roleName"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Regional Manager"
              className={errors.name ? 'admin-input-error' : ''}
            />
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          <div className="field">
            <label htmlFor="roleSystem">Backend RBAC mapping *</label>
            <select
              id="roleSystem"
              value={form.systemRole}
              disabled={isEdit && role.isSystem}
              onChange={(e) => updateField('systemRole', e.target.value)}
            >
              {SYSTEM_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="muted" style={{ fontSize: 11 }}>
              Actual server access is strictly enforced by this system role — never by the role name.
            </span>
          </div>

          <div className="field">
            <label htmlFor="roleStatus">Status</label>
            <select
              id="roleStatus"
              value={form.status}
              disabled={isEdit && role.isSystem}
              onChange={(e) => updateField('status', e.target.value)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="field admin-form-span-2">
            <label htmlFor="roleDesc">Description</label>
            <textarea
              id="roleDesc"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Describe the scope and responsibilities of this role"
            />
          </div>
        </div>

        <div className="section-head" style={{ marginTop: 8, marginBottom: 8 }}>
          <div className="admin-card-title-group">
            <h2 style={{ fontSize: 14 }}>Module permissions ({persistenceLabel})</h2>
            <small>Select quick presets or toggle individual module actions</small>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn small secondary" onClick={() => applyPreset('read-only')}>
              Read-only
            </button>
            <button type="button" className="btn small secondary" onClick={() => applyPreset('operational')}>
              Operational
            </button>
            <button type="button" className="btn small secondary" onClick={() => applyPreset('administrative')}>
              Administrative
            </button>
          </div>
        </div>

        <div className="admin-perm-wrap">
          <table className="admin-perm-table">
            <thead>
              <tr>
                <th>Module</th>
                {PERMISSION_ACTIONS.map((act) => (
                  <th key={act}>{act}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MODULES.map((mod) => {
                const granted = form.permissions[mod] || [];
                return (
                  <tr key={mod}>
                    <td>{mod}</td>
                    {PERMISSION_ACTIONS.map((act) => (
                      <td key={act}>
                        <input
                          type="checkbox"
                          className="admin-perm-check"
                          aria-label={`${mod} ${act}`}
                          checked={granted.includes(act)}
                          onChange={() => togglePermission(mod, act)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save role' : 'Create role'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
