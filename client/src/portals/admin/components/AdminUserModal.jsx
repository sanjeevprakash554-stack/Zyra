import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  SYSTEM_ROLE_OPTIONS,
} from '../../../seed/admin.seed';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import EmployeeAvatar from './EmployeeAvatar';

function accessTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Revoked') return 'red';
  return 'orange';
}

export default function AdminUserModal({
  mode = 'invite',
  user = null,
  currentUserEmail = '',
  existingUsers = [],
  departments = [],
  designations = [],
  roles = [],
  auditLogs = [],
  persistenceLabel = 'Session only',
  onInvite,
  onSave,
  onResetPassword,
  onRevokeAccess,
  onListSessions,
  onRevokeSession,
  onRevokeAllSessions,
  onClose,
}) {
  const isDetail = mode === 'detail' && Boolean(user);
  const isEdit = mode === 'edit' && Boolean(user);

  const isSelf =
    Boolean(user && currentUserEmail) &&
    String(user.email || '').toLowerCase() === String(currentUserEmail).toLowerCase();

  const selectableDepartments = useMemo(() => {
    const active = departments.filter((d) => d.status === 'Active');
    if (
      isEdit &&
      user?.department &&
      !active.some((d) => d.name.toLowerCase() === user.department.toLowerCase())
    ) {
      return [...active, { id: 'current', name: user.department, status: 'Inactive' }];
    }
    return active;
  }, [departments, isEdit, user]);

  const selectableRoles = useMemo(() => {
    const active = roles.filter((r) => r.status === 'Active');
    if (isEdit && user?.customRoleId && !active.some((r) => r.id === user.customRoleId)) {
      const current = roles.find((r) => r.id === user.customRoleId);
      if (current) return [...active, current];
    }
    return active;
  }, [roles, isEdit, user]);

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    department: user?.department || selectableDepartments[0]?.name || 'Engineering',
    designation: user?.designation || '',
    customRoleId: user?.customRoleId
      ? String(user.customRoleId)
      : String(selectableRoles.find((r) => r.systemRole === 'user')?.id || selectableRoles[0]?.id || ''),
    systemRole: user?.role || 'user',
    accessStatus: user?.accessStatus === 'Inactive' ? 'Inactive' : 'Active',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const isApi = persistenceLabel === 'API / Database';
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState('');

  const loadSessions = useCallback(async () => {
    if (!isDetail || !isApi || !user?.id || !onListSessions) return;
    setSessionsLoading(true);
    setSessionsError('');
    try {
      const res = await onListSessions(user.id);
      setSessions(Array.isArray(res?.sessions) ? res.sessions : []);
    } catch (err) {
      setSessionsError(err.message || 'Unable to load active sessions.');
    } finally {
      setSessionsLoading(false);
    }
  }, [isDetail, isApi, user?.id, onListSessions]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const compatibleDesignations = useMemo(() => {
    return designations.filter((d) => {
      const matchDept =
        String(d.department || '').toLowerCase() === String(form.department || '').toLowerCase();
      if (!matchDept) return false;
      if (d.status === 'Active') return true;
      return (
        isEdit &&
        String(user?.department || '').toLowerCase() === String(form.department || '').toLowerCase() &&
        String(user?.designation || '').toLowerCase() === String(d.name || '').toLowerCase()
      );
    });
  }, [designations, form.department, isEdit, user]);

  const userAuditActivity = useMemo(() => {
    if (!isDetail || !user) return [];
    const targetKey = String(user.fullName || '').toLowerCase();
    const codeKey = String(user.employeeCode || '').toLowerCase();
    return auditLogs
      .filter(
        (e) =>
          String(e.target || '').toLowerCase().includes(targetKey) ||
          (codeKey && String(e.recordId || '').toLowerCase() === codeKey)
      )
      .slice(0, 6);
  }, [isDetail, user, auditLogs]);

  function handleDepartmentChange(nextDept) {
    setForm((prev) => {
      const stillValid = designations.some(
        (d) =>
          String(d.department || '').toLowerCase() === String(nextDept).toLowerCase() &&
          String(d.name || '').toLowerCase() === String(prev.designation || '').toLowerCase() &&
          d.status === 'Active'
      );
      return {
        ...prev,
        department: nextDept,
        designation: stillValid ? prev.designation : '',
      };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.department;
      delete next.designation;
      return next;
    });
  }

  function handleRoleChange(roleId) {
    const matched = roles.find((r) => r.id === Number(roleId));
    setForm((prev) => ({
      ...prev,
      customRoleId: roleId,
      systemRole: matched?.systemRole || prev.systemRole,
    }));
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
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanName = form.fullName.trim();

    if (isEdit && (!cleanName || cleanName.length < 2)) {
      next.fullName = 'Full name must be at least 2 characters.';
    }
    if (!cleanEmail) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      next.email = 'Enter a valid email address.';
    } else if (
      existingUsers.some(
        (u) => (!isEdit || u.id !== user.id) && String(u.email).toLowerCase() === cleanEmail
      )
    ) {
      next.email = `Email "${cleanEmail}" is already registered.`;
    }
    if (!form.department) next.department = 'Select a department.';
    if (!form.designation) next.designation = 'Select a compatible designation.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (isEdit) {
        await onSave(user.id, {
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          department: form.department,
          designation: form.designation,
          customRoleId: form.customRoleId ? Number(form.customRoleId) : null,
          role: form.systemRole,
          accessStatus: form.accessStatus,
        });
      } else {
        await onInvite({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          department: form.department,
          designation: form.designation,
          customRoleId: form.customRoleId ? Number(form.customRoleId) : null,
          systemRole: form.systemRole,
        });
      }
      onClose();
    } catch (err) {
      setErrors((prev) => ({ ...prev, form: err.message || 'Operation failed.' }));
    } finally {
      setSubmitting(false);
    }
  }

  if (isDetail && user) {
    return (
      <Modal title="User profile & effective permissions" wide onClose={onClose}>
        <div className="admin-profile-hero">
          <EmployeeAvatar name={user.fullName} src={user.avatarUrl} size="lg" />
          <div className="admin-profile-hero-main">
            <h3>{user.fullName}</h3>
            <p>
              {user.email} · {user.department} / {user.designation}
            </p>
            <div className="admin-badge-row">
              <Pill tone="blue">{user.employeeCode}</Pill>
              <Pill tone="blue">{user.customRoleName}</Pill>
              <Pill>Backend RBAC: {user.role}</Pill>
              <Pill tone={accessTone(user.accessStatus)}>{user.accessStatus}</Pill>
            </div>
          </div>
        </div>

        <div className="admin-detail-grid" style={{ marginBottom: 14 }}>
          <div className="admin-detail-card">
            <h4>Account &amp; access</h4>
            <div className="admin-detail-row">
              <span>Assigned role</span>
              <b>{user.customRoleName}</b>
            </div>
            <div className="admin-detail-row">
              <span>Backend RBAC role</span>
              <b>{user.role}</b>
            </div>
            <div className="admin-detail-row">
              <span>Access status</span>
              <b>{user.accessStatus}</b>
            </div>
            <div className="admin-detail-row">
              <span>Last login</span>
              <b>{user.lastLogin || '—'}</b>
            </div>
            <div className="admin-detail-row">
              <span>Account created</span>
              <b>{user.accountCreated || '—'}</b>
            </div>
          </div>

          <div className="admin-detail-card">
            <h4>Recent audit activity</h4>
            {userAuditActivity.length ? (
              userAuditActivity.map((entry) => (
                <div className="admin-detail-row" key={entry.id}>
                  <span>
                    {entry.module} · {entry.action}
                  </span>
                  <b className="muted" style={{ fontWeight: 500 }}>
                    {entry.timestamp}
                  </b>
                </div>
              ))
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                No audit activity recorded for this user in the current session.
              </p>
            )}
          </div>
        </div>

        {isApi && (
          <div style={{ marginBottom: 14 }}>
            <div className="section-head" style={{ marginBottom: 8 }}>
              <div className="admin-form-section-title" style={{ margin: 0 }}>
                Server sessions (API / Database)
              </div>
              {sessions.some((s) => s.status === 'Active') && onRevokeAllSessions && (
                <button
                  type="button"
                  className="btn small danger"
                  disabled={sessionsLoading}
                  onClick={async () => {
                    setSessionsLoading(true);
                    try {
                      await onRevokeAllSessions(user.id, user.fullName);
                      await loadSessions();
                    } catch (err) {
                      setSessionsError(err.message || 'Could not revoke sessions.');
                    } finally {
                      setSessionsLoading(false);
                    }
                  }}
                >
                  Revoke all active sessions
                </button>
              )}
            </div>
            {sessionsError && <p className="error-text" style={{ marginBottom: 8 }}>{sessionsError}</p>}
            {sessionsLoading ? (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>Loading sessions…</p>
            ) : sessions.length ? (
              <div className="admin-detail-card">
                {sessions.slice(0, 8).map((s) => (
                  <div className="admin-detail-row" key={s.sessionId}>
                    <span>
                      <code>{s.sessionHint}</code> · {s.ipAddress} · {s.userAgent}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Pill tone={s.status === 'Active' ? 'green' : s.status === 'Revoked' ? 'red' : 'orange'}>
                        {s.status}
                      </Pill>
                      {s.status === 'Active' && onRevokeSession && (
                        <button
                          type="button"
                          className="btn small secondary"
                          onClick={async () => {
                            try {
                              await onRevokeSession(s.sessionId, user.fullName);
                              await loadSessions();
                            } catch (err) {
                              setSessionsError(err.message || 'Could not revoke session.');
                            }
                          }}
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                No sessions recorded for this user.
              </p>
            )}
          </div>
        )}

        <div className="admin-form-section-title">
          Effective permissions ({user.customRoleName} · {persistenceLabel})
        </div>
        <div className="admin-perm-wrap" style={{ marginBottom: 12 }}>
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
                const granted = user.effectivePermissions?.[mod] || [];
                return (
                  <tr key={mod}>
                    <td>{mod}</td>
                    {PERMISSION_ACTIONS.map((act) => (
                      <td key={act}>
                        {granted.includes(act) ? (
                          <Pill tone="green">Yes</Pill>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn secondary" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => onResetPassword(user)}
          >
            Request password reset
          </button>
          {!isSelf && user.accessStatus === 'Active' && (
            <button
              type="button"
              className="btn danger"
              onClick={() => onRevokeAccess(user)}
            >
              Revoke access
            </button>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={isEdit ? `Edit user · ${user.employeeCode}` : 'Invite new user'}
      wide
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 12 }}>
            {errors.form}
          </p>
        )}

        {!isEdit && (
          <p className="muted" style={{ marginTop: -4, marginBottom: 12, fontSize: 12 }}>
            Invitation workflow: No password is entered or stored by Admin. The invited user sets
            their own password when completing registration.
          </p>
        )}

        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="usrName">Full name {isEdit ? '*' : '(optional)'}</label>
            <input
              id="usrName"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="e.g. Kavya Nair"
              className={errors.fullName ? 'admin-input-error' : ''}
            />
            {errors.fullName && <span className="error-text">{errors.fullName}</span>}
          </div>

          <div className="field">
            <label htmlFor="usrEmail">Work email *</label>
            <input
              id="usrEmail"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="name@company.com"
              className={errors.email ? 'admin-input-error' : ''}
            />
            {errors.email && <span className="error-text">{errors.email}</span>}
          </div>

          <div className="field">
            <label htmlFor="usrDept">Department *</label>
            <select
              id="usrDept"
              value={form.department}
              onChange={(e) => handleDepartmentChange(e.target.value)}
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
            <label htmlFor="usrDesig">Designation *</label>
            <select
              id="usrDesig"
              value={form.designation}
              onChange={(e) => updateField('designation', e.target.value)}
              className={errors.designation ? 'admin-input-error' : ''}
            >
              <option value="">
                {compatibleDesignations.length
                  ? `Select designation in ${form.department}…`
                  : `No active designations in ${form.department}`}
              </option>
              {compatibleDesignations.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                  {d.status !== 'Active' ? ' (Inactive)' : ''}
                </option>
              ))}
            </select>
            {errors.designation && <span className="error-text">{errors.designation}</span>}
          </div>

          <div className="field">
            <label htmlFor="usrCustomRole">Assigned role *</label>
            <select
              id="usrCustomRole"
              value={form.customRoleId}
              disabled={isSelf}
              onChange={(e) => handleRoleChange(e.target.value)}
            >
              {selectableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (RBAC: {r.systemRole})
                </option>
              ))}
            </select>
            {isSelf && (
              <span className="muted" style={{ fontSize: 11 }}>
                You cannot change your own active Admin role.
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="usrSystemRole">Underlying backend RBAC role</label>
            <select
              id="usrSystemRole"
              value={form.systemRole}
              disabled
            >
              {SYSTEM_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {isEdit && (
            <div className="field">
              <label htmlFor="usrStatus">Access status</label>
              <select
                id="usrStatus"
                value={form.accessStatus}
                disabled={isSelf}
                onChange={(e) => updateField('accessStatus', e.target.value)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          )}
        </div>

        <p className="muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
          {persistenceLabel === 'API / Database'
            ? 'Security note: Assigned role and module permissions are persisted in PostgreSQL and enforced server-side via requirePermission().'
            : 'Security note: Running in Demo mode — role labels & granular module permissions are Session only.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Send invitation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
