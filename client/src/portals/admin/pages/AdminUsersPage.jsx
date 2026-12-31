import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  KeyRound,
  MailPlus,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  ShieldOff,
  ToggleRight,
  Trash2,
  UserCheck,
  UserCog,
  UserMinus,
  Users,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
} from '../../../seed/admin.seed';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import EmployeeAvatar from '../components/EmployeeAvatar';
import AdminUserModal from '../components/AdminUserModal';
import AdminRoleModal from '../components/AdminRoleModal';
import { useAdminStore } from '../services/adminStore';

function accessTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Revoked') return 'red';
  return 'orange';
}

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminUsersPage() {
  const {
    user: currentUser,
    dataMode,
    adminUsers,
    roles,
    apiPermissions,
    adminInvitations,
    departments,
    designations,
    auditLogs,
    usersLoading,
    refreshUsersAndInvitations,
    inviteUser,
    revokeInvitation,
    updateUserRecord,
    toggleUserAccessStatus,
    revokeUserAccess,
    listUserSessions,
    revokeSingleSession,
    revokeAllSessions,
    requestPasswordReset,
    removeEmployee,
    createRole,
    updateRole,
    updateRolePermissions,
    toggleRoleStatus,
    deleteRole,
    assignUserRole,
  } = useAdminStore();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('users');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [userModal, setUserModal] = useState(null); // { mode: 'invite' | 'edit' | 'detail', user }
  const [roleModal, setRoleModal] = useState(null); // { mode: 'create' | 'edit' | 'detail', role }
  const [selectedMatrixRoleId, setSelectedMatrixRoleId] = useState(roles[0]?.id || 1);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    if (dataMode === 'api') {
      refreshUsersAndInvitations();
    }
  }, [dataMode, refreshUsersAndInvitations]);

  const kpis = useMemo(
    () => ({
      total: adminUsers.length,
      active: adminUsers.filter((u) => u.accessStatus === 'Active').length,
      inactive: adminUsers.filter((u) => u.accessStatus !== 'Active').length,
      pendingInvites: adminInvitations.filter((i) => i.status === 'Pending').length,
    }),
    [adminUsers, adminInvitations]
  );

  const departmentOptions = useMemo(() => {
    const unique = Array.from(new Set(adminUsers.map((u) => u.department).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All departments' }, ...unique.map((d) => ({ value: d, label: d }))];
  }, [adminUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminUsers.filter((u) => {
      if (departmentFilter !== 'all' && u.department !== departmentFilter) return false;
      if (roleFilter !== 'all' && u.customRoleName !== roleFilter && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.accessStatus !== statusFilter) return false;
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.employeeCode} ${u.department} ${u.designation} ${u.customRoleName} ${u.role}`
        .toLowerCase()
        .includes(q);
    });
  }, [adminUsers, search, departmentFilter, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageUsers = filteredUsers.slice(startIdx, startIdx + pageSize);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roles.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.code} ${r.name} ${r.systemRole} ${r.description}`.toLowerCase().includes(q);
    });
  }, [roles, search, statusFilter]);

  const matrixRole = useMemo(
    () => roles.find((r) => r.id === Number(selectedMatrixRoleId)) || roles[0],
    [roles, selectedMatrixRoleId]
  );

  const activeRoleModalObj = useMemo(() => {
    if (!roleModal?.role) return null;
    return roles.find((r) => r.id === roleModal.role.id) || roleModal.role;
  }, [roleModal, roles]);

  function handleTabChange(nextTab) {
    if (nextTab !== activeTab) {
      setSearch('');
      setDepartmentFilter('all');
      setRoleFilter('all');
      setStatusFilter('all');
      setPage(1);
      setActiveTab(nextTab);
    }
  }

  function resetFilters() {
    setSearch('');
    setDepartmentFilter('all');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshUsersAndInvitations();
      if (ok) showToast('Users and invitations synced from server');
    } else {
      showToast('Users and roles refreshed (session data)');
    }
  }

  function handleExportUsersCsv() {
    const headers = [
      'Employee ID',
      'Full Name',
      'Email',
      'Department',
      'Designation',
      'Assigned Role',
      'Backend RBAC Role',
      'Access Status',
      'Last Login',
      'Account Created',
    ];
    const rows = filteredUsers.map((u) => [
      u.employeeCode,
      u.fullName,
      u.email,
      u.department,
      u.designation,
      u.customRoleName,
      u.role,
      u.accessStatus,
      u.lastLogin,
      u.accountCreated,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.NAME.toLowerCase()}-users.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredUsers.length} users`);
  }

  async function toggleMatrixPermission(mod, action) {
    if (!matrixRole) return;
    const current = matrixRole.permissions?.[mod] || [];
    const nextActions = current.includes(action)
      ? current.filter((a) => a !== action)
      : [...current, action];
    try {
      await updateRolePermissions(matrixRole.id, {
        ...(matrixRole.permissions || {}),
        [mod]: nextActions,
      });
    } catch (err) {
      showToast(err.message || 'Could not update role permissions');
    }
  }

  async function handleToggleRoleStatus(role) {
    try {
      await toggleRoleStatus(role.id);
    } catch (err) {
      showToast(err.message || 'Could not update role status');
    }
  }

  const isApi = dataMode === 'api';
  const roleModules = apiPermissions?.modules?.length ? apiPermissions.modules : PERMISSION_MODULES;
  const roleActions = apiPermissions?.actions?.length ? apiPermissions.actions : PERMISSION_ACTIONS;
  const persistenceLabel = isApi ? 'API / Database' : 'Session only';
  const persistenceTone = isApi ? 'green' : 'orange';

  async function runConfirmedAction() {
    if (!confirmAction) return;
    try {
      await confirmAction.onConfirm();
    } catch (err) {
      showToast(err.message || 'Action could not be completed');
    } finally {
      setConfirmAction(null);
    }
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="User & role management"
        subtitle="Manage user access, invitations, role assignments, and permissions across the Admin/MD Portal"
        badge={isApi ? 'Hybrid API / Session' : 'Session only'}
        badgeTone={isApi ? 'blue' : 'orange'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={usersLoading}
            >
              <RefreshCw size={15} className={usersLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={handleExportUsersCsv}
              disabled={!filteredUsers.length}
            >
              <Download size={15} />
              Export CSV
            </button>
            {activeTab === 'roles' ? (
              <button
                type="button"
                className="btn"
                onClick={() => setRoleModal({ mode: 'create', role: null })}
              >
                <Plus size={15} />
                Create role
              </button>
            ) : (
              <button
                type="button"
                className="btn"
                onClick={() => setUserModal({ mode: 'invite', user: null })}
              >
                <MailPlus size={15} />
                Invite user
              </button>
            )}
          </>
        }
      />

      {/* KPI Cards */}
      <section className="admin-kpi-grid" aria-label="User access KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Total users"
            value={kpis.total}
            note={`${roles.length} configured roles`}
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Active users"
            value={kpis.active}
            note="With portal access"
            icon={<UserCheck size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Inactive / revoked"
            value={kpis.inactive}
            note="Deactivated or revoked access"
            icon={<UserMinus size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Pending invitations"
            value={kpis.pendingInvites}
            note="Awaiting onboarding"
            icon={<MailPlus size={17} />}
          />
        </div>
      </section>

      {/* Main Tabbed Console */}
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="User and role views">
          {[
            { key: 'users', label: `Users (${adminUsers.length})` },
            { key: 'roles', label: `Roles (${roles.length})` },
            { key: 'permissions', label: 'Permission matrix' },
            { key: 'invitations', label: `Invitations (${adminInvitations.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`admin-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Users Directory */}
        {activeTab === 'users' && (
          <div>
            <FilterBar
              searchValue={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              searchPlaceholder="Search name, email, ID, role…"
              filters={[
                {
                  key: 'department',
                  label: 'Filter by department',
                  value: departmentFilter,
                  onChange: (v) => {
                    setDepartmentFilter(v);
                    setPage(1);
                  },
                  options: departmentOptions,
                },
                {
                  key: 'role',
                  label: 'Filter by role',
                  value: roleFilter,
                  onChange: (v) => {
                    setRoleFilter(v);
                    setPage(1);
                  },
                  options: [
                    { value: 'all', label: 'All roles' },
                    ...roles.map((r) => ({ value: r.name, label: r.name })),
                  ],
                },
                {
                  key: 'status',
                  label: 'Filter by access status',
                  value: statusFilter,
                  onChange: (v) => {
                    setStatusFilter(v);
                    setPage(1);
                  },
                  options: [
                    { value: 'all', label: 'All statuses' },
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' },
                    { value: 'Revoked', label: 'Revoked' },
                  ],
                },
              ]}
              onReset={resetFilters}
            />

            {pageUsers.length ? (
              <>
                <DataTable
                  headers={[
                    'User',
                    'Emp ID',
                    'Department',
                    'Designation',
                    'Assigned role',
                    'Access',
                    'Last login',
                    'Created',
                    'Actions',
                  ]}
                >
                  {pageUsers.map((u) => {
                    const isSelf =
                      Boolean(currentUser?.email) &&
                      String(u.email).toLowerCase() === String(currentUser.email).toLowerCase();
                    return (
                      <tr
                        key={u.id}
                        className="clickable-row"
                        onClick={() => setUserModal({ mode: 'detail', user: u })}
                      >
                        <td>
                          <div className="person">
                            <EmployeeAvatar name={u.fullName} src={u.avatarUrl} size="sm" />
                            <div>
                              <b>{u.fullName}</b>
                              <span className="admin-emp-sub">{u.email}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="admin-emp-code">{u.employeeCode}</span>
                        </td>
                        <td>{u.department}</td>
                        <td>{u.designation}</td>
                        <td>
                          <Pill tone="blue">{u.customRoleName}</Pill>
                          <span className="admin-emp-sub">RBAC: {u.role}</span>
                        </td>
                        <td>
                          <Pill tone={accessTone(u.accessStatus)}>{u.accessStatus}</Pill>
                        </td>
                        <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                          {u.lastLogin}
                        </td>
                        <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                          {u.accountCreated}
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="admin-icon-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              title="View user details"
                              aria-label={`View ${u.fullName}`}
                              onClick={() => setUserModal({ mode: 'detail', user: u })}
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              title="Edit user / assign role"
                              aria-label={`Edit ${u.fullName}`}
                              onClick={() => setUserModal({ mode: 'edit', user: u })}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              title="Request password reset"
                              aria-label={`Reset password for ${u.fullName}`}
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Request password reset',
                                  message: `Initiate a password reset request for ${u.fullName} (${u.email})? No password or token will be exposed or logged.`,
                                  confirmLabel: 'Request reset',
                                  onConfirm: () => requestPasswordReset(u.id),
                                })
                              }
                            >
                              <KeyRound size={14} />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              title={u.accessStatus === 'Active' ? 'Deactivate' : 'Activate'}
                              aria-label={`Toggle access for ${u.fullName}`}
                              disabled={isSelf}
                              onClick={() =>
                                setConfirmAction({
                                  title:
                                    u.accessStatus === 'Active'
                                      ? 'Deactivate account'
                                      : 'Activate account',
                                  message: `Change access status for ${u.fullName} to ${u.accessStatus === 'Active' ? 'Inactive' : 'Active'}?`,
                                  confirmLabel:
                                    u.accessStatus === 'Active' ? 'Deactivate' : 'Activate',
                                  tone: u.accessStatus === 'Active' ? 'danger' : 'primary',
                                  onConfirm: () =>
                                    toggleUserAccessStatus(
                                      u.id,
                                      u.accessStatus === 'Active' ? 'Inactive' : 'Active'
                                    ),
                                })
                              }
                            >
                              <ToggleRight size={14} />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn danger"
                              title={isSelf ? 'Cannot revoke own access' : 'Revoke access'}
                              aria-label={`Revoke access for ${u.fullName}`}
                              disabled={isSelf || u.accessStatus === 'Revoked'}
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Revoke user access',
                                  message: `Revoke portal access for ${u.fullName} (${u.email})? Their account will be deactivated and flagged as Revoked.`,
                                  confirmLabel: 'Revoke access',
                                  tone: 'danger',
                                  onConfirm: () => revokeUserAccess(u.id),
                                })
                              }
                            >
                              <ShieldOff size={14} />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn danger"
                              title={isSelf ? 'Cannot deactivate own account' : 'Deactivate / remove user'}
                              aria-label={`Remove ${u.fullName}`}
                              disabled={isSelf || u.accessStatus !== 'Active'}
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Deactivate user account',
                                  message: `Safely deactivate ${u.fullName} (${u.employeeCode}) while preserving historical attendance, leave, and payroll records?`,
                                  confirmLabel: 'Deactivate',
                                  tone: 'danger',
                                  onConfirm: () => removeEmployee(u.id, { hard: false }),
                                })
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </DataTable>

                <div className="admin-pagination">
                  <div>
                    Showing <b>{startIdx + 1}</b>–
                    <b>{Math.min(startIdx + pageSize, filteredUsers.length)}</b> of{' '}
                    <b>{filteredUsers.length}</b> users
                  </div>
                  <div className="admin-pagination-controls">
                    <label htmlFor="usrPageSize" className="muted">
                      Rows:
                    </label>
                    <select
                      id="usrPageSize"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                    >
                      {[5, 10, 20].map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="admin-page-btn"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`admin-page-btn ${safePage === num ? 'active' : ''}`}
                        onClick={() => setPage(num)}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="admin-page-btn"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={<UserCog size={20} />}
                title="No matching users"
                description="Try adjusting your search or filter selections."
                action={
                  <button type="button" className="btn secondary small" onClick={resetFilters}>
                    Clear filters
                  </button>
                }
              />
            )}
          </div>
        )}

        {/* Tab 2: Roles Directory */}
        {activeTab === 'roles' && (
          <div>
            <FilterBar
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search role code, name, or description…"
              filters={[
                {
                  key: 'status',
                  label: 'Filter by status',
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: [
                    { value: 'all', label: 'All statuses' },
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' },
                  ],
                },
              ]}
              onReset={resetFilters}
            />

            {filteredRoles.length ? (
              <DataTable
                headers={[
                  'Code',
                  'Role name',
                  'Backend RBAC',
                  'Description',
                  'Users',
                  'Permissions',
                  'Status',
                  'Created',
                  'Actions',
                ]}
              >
                {filteredRoles.map((role) => (
                  <tr
                    key={role.id}
                    className="clickable-row"
                    onClick={() => setRoleModal({ mode: 'detail', role })}
                  >
                    <td>
                      <span className="admin-emp-code">{role.code}</span>
                    </td>
                    <td>
                      <b>{role.name}</b>
                      {role.isSystem && (
                        <span className="admin-emp-sub">Core role</span>
                      )}
                    </td>
                    <td>
                      <Pill tone="blue">{role.systemRole}</Pill>
                    </td>
                    <td className="muted" style={{ maxWidth: 260 }}>
                      {role.description || '—'}
                    </td>
                    <td>
                      <b>{role.userCount}</b>
                    </td>
                    <td className="muted">
                      {role.totalPermCount} actions · {role.moduleCount} modules
                    </td>
                    <td>
                      <Pill tone={role.status === 'Active' ? 'green' : 'red'}>
                        {role.status}
                      </Pill>
                    </td>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                      {role.createdAt}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="admin-icon-actions">
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="View role details & assign users"
                          aria-label={`View ${role.name}`}
                          onClick={() => setRoleModal({ mode: 'detail', role })}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="Edit role & permissions"
                          aria-label={`Edit ${role.name}`}
                          onClick={() => setRoleModal({ mode: 'edit', role })}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title={role.isSystem ? 'Core role cannot be deactivated' : 'Toggle status'}
                          aria-label={`Toggle status for ${role.name}`}
                          disabled={role.isSystem}
                          onClick={() => handleToggleRoleStatus(role)}
                        >
                          <ToggleRight size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          title={
                            role.isSystem
                              ? 'Core role cannot be deleted'
                              : role.userCount > 0
                                ? 'Reassign users before deleting'
                                : 'Delete role'
                          }
                          aria-label={`Delete ${role.name}`}
                          disabled={role.isSystem || role.userCount > 0}
                          onClick={() =>
                            setConfirmAction({
                              title: 'Delete custom role',
                              message: `Permanently delete unused custom role "${role.name}" (${role.code})${isApi ? ' from the database' : ' from this session'}?`,
                              confirmLabel: 'Delete',
                              tone: 'danger',
                              onConfirm: () => deleteRole(role.id),
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState
                icon={<Shield size={20} />}
                title="No matching roles"
                description="Try clearing your filters or creating a new role."
              />
            )}
          </div>
        )}

        {/* Tab 3: Permission Matrix */}
        {activeTab === 'permissions' && matrixRole && (
          <div>
            <div className="admin-filter-bar" style={{ marginBottom: 12 }}>
              <div className="admin-filter-controls">
                <label htmlFor="matrixRoleSelect" className="muted" style={{ fontSize: 12 }}>
                  Inspect &amp; configure role:
                </label>
                <select
                  id="matrixRoleSelect"
                  value={matrixRole.id}
                  onChange={(e) => setSelectedMatrixRoleId(Number(e.target.value))}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (RBAC: {r.systemRole})
                    </option>
                  ))}
                </select>
                <Pill tone={persistenceTone}>{isApi ? 'Database-enforced RBAC' : 'Session-only matrix'}</Pill>
                <Pill tone="blue">System role: {matrixRole.systemRole}</Pill>
              </div>
            </div>

            <div className="admin-perm-wrap">
              <table className="admin-perm-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    {roleActions.map((act) => (
                      <th key={act}>{act}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {roleModules.map((mod) => {
                    const granted = matrixRole.permissions?.[mod] || [];
                    return (
                      <tr key={mod}>
                        <td>{mod}</td>
                        {roleActions.map((act) => (
                          <td key={act}>
                            <input
                              type="checkbox"
                              className="admin-perm-check"
                              aria-label={`${matrixRole.name} ${mod} ${act}`}
                              checked={granted.includes(act)}
                              onChange={() => toggleMatrixPermission(mod, act)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className={isApi ? 'muted' : 'warn-text'} style={{ marginTop: 10 }}>
              {isApi ? (
                <>
                  RBAC enforcement active: Permissions saved above are persisted in PostgreSQL
                  and enforced on every Admin API endpoint via <code>requirePermission()</code>.
                </>
              ) : (
                <>
                  Demo mode notice: Granular permission checkboxes above are Session-only previews.
                  In API mode, permissions persist in PostgreSQL and are enforced by backend RBAC
                  middleware.
                </>
              )}
            </p>
          </div>
        )}

        {/* Tab 4: Pending Invitations */}
        {activeTab === 'invitations' && (
          <div>
            {adminInvitations.length ? (
              <DataTable
                headers={[
                  'Email',
                  'Department',
                  'Designation',
                  'Role',
                  'Status',
                  'Expires',
                  'Persistence',
                  'Action',
                ]}
              >
                {adminInvitations.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <b>{inv.email}</b>
                    </td>
                    <td>{inv.department || '—'}</td>
                    <td>{inv.designation || '—'}</td>
                    <td>
                      <Pill tone="blue">{inv.customRoleName || inv.access}</Pill>
                    </td>
                    <td>
                      <Pill
                        tone={
                          inv.status === 'Completed'
                            ? 'green'
                            : inv.status === 'Expired'
                              ? 'red'
                              : 'orange'
                        }
                      >
                        {inv.status}
                      </Pill>
                    </td>
                    <td className="muted">{inv.expiresAt || '—'}</td>
                    <td>
                      <Pill tone={inv.persistence === 'API / Database' ? 'green' : 'orange'}>
                        {inv.persistence || (dataMode === 'api' ? 'API / Database' : 'Session only')}
                      </Pill>
                    </td>
                    <td>
                      {inv.status === 'Pending' ? (
                        <button
                          type="button"
                          className="btn small danger"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Revoke invitation',
                              message: `Cancel pending invitation for "${inv.email}"?`,
                              confirmLabel: 'Revoke',
                              tone: 'danger',
                              onConfirm: () => revokeInvitation(inv.id),
                            })
                          }
                        >
                          Revoke
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState
                icon={<MailPlus size={20} />}
                title="No pending invitations"
                description="Use Invite user to onboard new members securely without setting plaintext passwords."
                action={
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => setUserModal({ mode: 'invite', user: null })}
                  >
                    Invite user
                  </button>
                }
              />
            )}
          </div>
        )}
      </section>

      <p className="footer-note">
        {isApi ? (
          <>
            Security &amp; persistence disclosure: Users, invitations, roles, role assignments,
            module permissions, <code>lastLoginAt</code>, server-side <code>UserSession</code>{' '}
            revocation, and hashed <code>PasswordResetToken</code> records persist in{' '}
            <b>PostgreSQL</b>. Persistent backend <code>AuditLog</code> writes are scheduled for{' '}
            <b>Sub-Phase 6.5</b>.
          </>
        ) : (
          <>
            Security &amp; persistence disclosure: Running in <b>Demo mode</b>. Changes persist for
            this browser session only.
          </>
        )}
      </p>

      {userModal && (
        <AdminUserModal
          mode={userModal.mode}
          user={userModal.user}
          currentUserEmail={currentUser?.email || ''}
          existingUsers={adminUsers}
          departments={departments}
          designations={designations}
          roles={roles}
          auditLogs={auditLogs}
          persistenceLabel={persistenceLabel}
          onInvite={inviteUser}
          onSave={updateUserRecord}
          onResetPassword={(target) => {
            setUserModal(null);
            setConfirmAction({
              title: 'Request password reset',
              message: `Initiate a password reset request for ${target.fullName} (${target.email})?`,
              confirmLabel: 'Request reset',
              onConfirm: () => requestPasswordReset(target.id),
            });
          }}
          onRevokeAccess={(target) => {
            setUserModal(null);
            setConfirmAction({
              title: 'Revoke user access',
              message: `Revoke portal access for ${target.fullName}?`,
              confirmLabel: 'Revoke access',
              tone: 'danger',
              onConfirm: () => revokeUserAccess(target.id),
            });
          }}
          onListSessions={listUserSessions}
          onRevokeSession={revokeSingleSession}
          onRevokeAllSessions={revokeAllSessions}
          onClose={() => setUserModal(null)}
        />
      )}

      {roleModal && (
        <AdminRoleModal
          mode={roleModal.mode}
          role={activeRoleModalObj}
          roles={roles}
          users={adminUsers}
          persistenceLabel={persistenceLabel}
          onSave={async (payload) =>
            roleModal.mode === 'edit' && roleModal.role
              ? updateRole(roleModal.role.id, payload)
              : createRole(payload)
          }
          onAssignUser={assignUserRole}
          onClose={() => setRoleModal(null)}
        />
      )}

      {confirmAction && (
        <ConfirmModal
          title={confirmAction.title}
          message={confirmAction.message}
          confirmLabel={confirmAction.confirmLabel}
          tone={confirmAction.tone || 'primary'}
          onConfirm={runConfirmedAction}
          onClose={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
