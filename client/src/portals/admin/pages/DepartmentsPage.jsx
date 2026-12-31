import { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  ToggleRight,
  Trash2,
  UserX,
  Users,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { formatINR } from '../../../utils/payroll';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import EmployeeAvatar from '../components/EmployeeAvatar';
import DepartmentModal from '../components/DepartmentModal';
import { useAdminStore } from '../services/adminStore';

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function DepartmentsPage() {
  const {
    dataMode,
    departments,
    departmentsLoading,
    employees,
    refreshDepartments,
    createDepartment,
    updateDepartment,
    toggleDepartmentStatus,
    deleteDepartment,
    assignEmployeeDepartment,
  } = useAdminStore();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalState, setModalState] = useState(null); // { mode: 'create' | 'edit' | 'detail', department }
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const counts = useMemo(
    () => ({
      total: departments.length,
      active: departments.filter((d) => d.status === 'Active').length,
      assigned: departments.reduce((a, d) => a + (d.employeeCount || 0), 0),
      withoutHead: departments.filter((d) => !d.headName).length,
    }),
    [departments]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return `${d.code} ${d.name} ${d.headName} ${d.description} ${d.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [departments, search, statusFilter]);

  // Keep detail modal synced with live department counts after employee reassignment
  const activeModalDept = useMemo(() => {
    if (!modalState?.department) return null;
    return departments.find((d) => d.id === modalState.department.id) || modalState.department;
  }, [modalState, departments]);

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshDepartments();
      if (ok) showToast('Departments synced from server');
    } else {
      showToast('Departments refreshed (session data)');
    }
  }

  function handleExportCsv() {
    const headers = ['Code', 'Department', 'Head', 'Employees', 'Share %', 'Avg Attendance %', 'Annual Budget (INR)', 'Status'];
    const rows = filtered.map((d) => [
      d.code,
      d.name,
      d.headName || 'Unassigned',
      d.employeeCount,
      d.share,
      d.avgAttendance,
      d.budget,
      d.status,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.NAME.toLowerCase()}-departments.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} departments`);
  }

  async function handleSave(payload) {
    if (modalState?.mode === 'edit' && modalState.department) {
      await updateDepartment(modalState.department.id, payload);
    } else {
      await createDepartment(payload);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    try {
      await toggleDepartmentStatus(statusTarget.id);
    } catch (err) {
      showToast(err.message || 'Could not update department status');
    } finally {
      setStatusTarget(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteDepartment(deleteTarget.id);
    } catch (err) {
      showToast(err.message || 'Could not delete department');
    } finally {
      setDeleteTarget(null);
    }
  }

  const isApi = dataMode === 'api';
  const persistenceLabel = isApi ? 'API / Database' : 'Session only';
  const persistenceTone = isApi ? 'green' : 'orange';

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Departments"
        subtitle="Manage organisational departments, heads, budgets, and live employee assignments"
        badge={persistenceLabel}
        badgeTone={persistenceTone}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={departmentsLoading}
            >
              <RefreshCw size={15} className={departmentsLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={handleExportCsv}
              disabled={!filtered.length}
            >
              <Download size={15} />
              Export CSV
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setModalState({ mode: 'create', department: null })}
            >
              <Plus size={15} />
              Add department
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Department KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Total departments"
            value={counts.total}
            note="Configured organisational units"
            icon={<Building2 size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Active departments"
            value={counts.active}
            note={`${counts.total - counts.active} inactive`}
            icon={<CheckCircle2 size={17} />}
          />
        </div>
        <div className="admin-kpi-card">
          <StatCard
            label="Assigned employees"
            value={counts.assigned}
            note="Synced live with Employees"
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Without head"
            value={counts.withoutHead}
            note="Departments pending head assignment"
            icon={<UserX size={17} />}
          />
        </div>
      </section>

      {/* Directory */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>Department directory</h2>
            <small>
              {filtered.length} matching {filtered.length === 1 ? 'department' : 'departments'}
            </small>
          </div>
          <Pill tone={persistenceTone}>Persistence: {persistenceLabel}</Pill>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search code, department, head…"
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

        {filtered.length ? (
          <DataTable
            headers={['Code', 'Department', 'Department head', 'Employees', 'Annual budget', 'Status', 'Actions']}
          >
            {filtered.map((dept) => (
              <tr
                key={dept.id}
                className="clickable-row"
                onClick={() => setModalState({ mode: 'detail', department: dept })}
              >
                <td>
                  <span className="admin-emp-code">{dept.code}</span>
                </td>
                <td>
                  <b>{dept.name}</b>
                  <span className="admin-emp-sub">
                    {dept.description ? `${dept.description.slice(0, 62)}${dept.description.length > 62 ? '…' : ''}` : '—'}
                  </span>
                </td>
                <td>
                  {dept.headName ? (
                    <div className="person">
                      <EmployeeAvatar name={dept.headName} src={dept.headAvatarUrl} size="sm" />
                      <div>
                        <b>{dept.headName}</b>
                        <span className="admin-emp-sub">{dept.headCode}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="muted">Unassigned</span>
                  )}
                </td>
                <td>
                  <b>{dept.employeeCount}</b>
                  <span className="admin-emp-sub">{dept.share}% share</span>
                </td>
                <td>{formatINR(dept.budget)}</td>
                <td>
                  <Pill tone={dept.status === 'Active' ? 'green' : 'red'}>{dept.status}</Pill>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="admin-icon-actions">
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title="View details & manage employees"
                      aria-label={`View details of ${dept.name}`}
                      onClick={() => setModalState({ mode: 'detail', department: dept })}
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title="Edit department"
                      aria-label={`Edit ${dept.name}`}
                      onClick={() => setModalState({ mode: 'edit', department: dept })}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title={`Mark ${dept.status === 'Active' ? 'Inactive' : 'Active'}`}
                      aria-label={`Toggle status of ${dept.name}`}
                      onClick={() => setStatusTarget(dept)}
                    >
                      <ToggleRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn danger"
                      title={
                        dept.employeeCount > 0
                          ? 'Reassign employees before deleting'
                          : 'Delete department'
                      }
                      aria-label={`Delete ${dept.name}`}
                      disabled={dept.employeeCount > 0}
                      onClick={() => setDeleteTarget(dept)}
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
            icon={<Building2 size={20} />}
            title="No matching departments"
            description="Adjust your search or status filter, or create a new department."
            action={
              <button type="button" className="btn secondary small" onClick={resetFilters}>
                Clear filters
              </button>
            }
          />
        )}
      </section>

      <p className="footer-note">
        {isApi ? (
          <>
            Persistence: Departments and employee department assignments are stored in{' '}
            <b>PostgreSQL</b> via authenticated Admin APIs. Renames sync legacy{' '}
            <code>User.department</code> and pending <code>Invitation.department</code> columns
            atomically.
          </>
        ) : (
          <>
            Persistence disclosure: Running in <b>Demo mode</b>. Changes persist for this browser
            session only. Set <code>VITE_DATA_MODE=api</code> to persist records in PostgreSQL.
          </>
        )}
      </p>

      {modalState && (
        <DepartmentModal
          mode={modalState.mode}
          department={activeModalDept}
          departments={departments}
          employees={employees}
          persistenceLabel={persistenceLabel}
          onSave={handleSave}
          onAssignEmployee={assignEmployeeDepartment}
          onClose={() => setModalState(null)}
        />
      )}

      {statusTarget && (
        <ConfirmModal
          title={`${statusTarget.status === 'Active' ? 'Deactivate' : 'Activate'} department`}
          message={`Change "${statusTarget.name}" status from ${statusTarget.status} to ${statusTarget.status === 'Active' ? 'Inactive' : 'Active'}? Inactive departments are hidden from new employee assignments while existing employees keep their assignment.`}
          confirmLabel={statusTarget.status === 'Active' ? 'Mark Inactive' : 'Mark Active'}
          tone={statusTarget.status === 'Active' ? 'danger' : 'primary'}
          onConfirm={handleConfirmStatusToggle}
          onClose={() => setStatusTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete department"
          message={`Permanently remove empty department "${deleteTarget.name}" (${deleteTarget.code})${isApi ? ' from the database' : ' from this session'}?`}
          confirmLabel="Delete"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
