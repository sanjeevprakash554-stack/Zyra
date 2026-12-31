import { useMemo, useState } from 'react';
import {
  Award,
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
import { DESIGNATION_LEVEL_OPTIONS } from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import DesignationModal from '../components/DesignationModal';
import { useAdminStore } from '../services/adminStore';

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function DesignationsPage() {
  const {
    dataMode,
    designations,
    designationsLoading,
    departments,
    employees,
    refreshDesignations,
    createDesignation,
    updateDesignation,
    toggleDesignationStatus,
    deleteDesignation,
    assignEmployeeDesignation,
  } = useAdminStore();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');

  const [modalState, setModalState] = useState(null); // { mode: 'create' | 'edit' | 'detail', designation }
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const departmentFilterOptions = useMemo(() => {
    const unique = Array.from(
      new Set([
        ...departments.map((d) => d.name),
        ...designations.map((d) => d.department),
      ].filter(Boolean))
    ).sort();
    return [
      { value: 'all', label: 'All departments' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [departments, designations]);

  const counts = useMemo(
    () => ({
      total: designations.length,
      active: designations.filter((d) => d.status === 'Active').length,
      assigned: designations.reduce((a, d) => a + (d.employeeCount || 0), 0),
      unassigned: designations.filter((d) => (d.employeeCount || 0) === 0).length,
    }),
    [designations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return designations.filter((d) => {
      if (departmentFilter !== 'all' && d.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (levelFilter !== 'all' && d.level !== levelFilter) return false;
      if (!q) return true;
      return `${d.code} ${d.name} ${d.description} ${d.department} ${d.level} ${d.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [designations, search, departmentFilter, statusFilter, levelFilter]);

  const activeModalDesig = useMemo(() => {
    if (!modalState?.designation) return null;
    return designations.find((d) => d.id === modalState.designation.id) || modalState.designation;
  }, [modalState, designations]);

  function resetFilters() {
    setSearch('');
    setDepartmentFilter('all');
    setStatusFilter('all');
    setLevelFilter('all');
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshDesignations();
      if (ok) showToast('Designations synced from server');
    } else {
      showToast('Designations refreshed (session data)');
    }
  }

  function handleExportCsv() {
    const headers = [
      'Code',
      'Designation',
      'Description',
      'Department',
      'Level',
      'Employees',
      'Min Salary (INR)',
      'Max Salary (INR)',
      'Status',
      'Created Date',
    ];
    const rows = filtered.map((d) => [
      d.code,
      d.name,
      d.description || '',
      d.department,
      d.level,
      d.employeeCount,
      d.minSalary,
      d.maxSalary,
      d.status,
      d.createdAt || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.NAME.toLowerCase()}-designations.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} designations`);
  }

  async function handleSave(payload) {
    if (modalState?.mode === 'edit' && modalState.designation) {
      await updateDesignation(modalState.designation.id, payload);
    } else {
      await createDesignation(payload);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    try {
      await toggleDesignationStatus(statusTarget.id);
    } catch (err) {
      showToast(err.message || 'Could not update designation status');
    } finally {
      setStatusTarget(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteDesignation(deleteTarget.id);
    } catch (err) {
      showToast(err.message || 'Could not delete designation');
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
        title="Designations"
        subtitle="Manage job titles, grades, salary bands, and live employee-to-designation mappings"
        badge={persistenceLabel}
        badgeTone={persistenceTone}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={designationsLoading}
            >
              <RefreshCw size={15} className={designationsLoading ? 'admin-spin' : ''} />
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
              onClick={() => setModalState({ mode: 'create', designation: null })}
            >
              <Plus size={15} />
              Add designation
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Designation KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Total designations"
            value={counts.total}
            note="Configured job titles"
            icon={<Award size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Active designations"
            value={counts.active}
            note={`${counts.total - counts.active} inactive`}
            icon={<CheckCircle2 size={17} />}
          />
        </div>
        <div className="admin-kpi-card">
          <StatCard
            label="Employees assigned"
            value={counts.assigned}
            note="Synced live with Employees"
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Without employees"
            value={counts.unassigned}
            note="Open or unused roles"
            icon={<UserX size={17} />}
          />
        </div>
      </section>

      {/* Directory */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>Designations directory</h2>
            <small>
              {filtered.length} matching {filtered.length === 1 ? 'designation' : 'designations'}
            </small>
          </div>
          <Pill tone={persistenceTone}>Persistence: {persistenceLabel}</Pill>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search code, title, department, level…"
          filters={[
            {
              key: 'department',
              label: 'Filter by department',
              value: departmentFilter,
              onChange: setDepartmentFilter,
              options: departmentFilterOptions,
            },
            {
              key: 'level',
              label: 'Filter by level',
              value: levelFilter,
              onChange: setLevelFilter,
              options: [
                { value: 'all', label: 'All levels' },
                ...DESIGNATION_LEVEL_OPTIONS.map((lvl) => ({ value: lvl, label: lvl })),
              ],
            },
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
            headers={[
              'Code',
              'Designation',
              'Department',
              'Employees',
              'Level',
              'Salary range',
              'Status',
              'Created',
              'Actions',
            ]}
          >
            {filtered.map((desig) => (
              <tr
                key={desig.id}
                className="clickable-row"
                onClick={() => setModalState({ mode: 'detail', designation: desig })}
              >
                <td>
                  <span className="admin-emp-code">{desig.code}</span>
                </td>
                <td>
                  <b>{desig.name}</b>
                  <span className="admin-emp-sub">
                    {desig.description
                      ? `${desig.description.slice(0, 58)}${desig.description.length > 58 ? '…' : ''}`
                      : '—'}
                  </span>
                </td>
                <td>{desig.department}</td>
                <td>
                  <b>{desig.employeeCount}</b>
                </td>
                <td>
                  <Pill tone="blue">{desig.level}</Pill>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {formatINR(desig.minSalary)} – {formatINR(desig.maxSalary)}
                </td>
                <td>
                  <Pill tone={desig.status === 'Active' ? 'green' : 'red'}>
                    {desig.status}
                  </Pill>
                </td>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                  {desig.createdAt || '—'}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="admin-icon-actions">
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title="View details & manage employees"
                      aria-label={`View details of ${desig.name}`}
                      onClick={() => setModalState({ mode: 'detail', designation: desig })}
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title="Edit designation"
                      aria-label={`Edit ${desig.name}`}
                      onClick={() => setModalState({ mode: 'edit', designation: desig })}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title={`Mark ${desig.status === 'Active' ? 'Inactive' : 'Active'}`}
                      aria-label={`Toggle status of ${desig.name}`}
                      onClick={() => setStatusTarget(desig)}
                    >
                      <ToggleRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn danger"
                      title={
                        desig.employeeCount > 0
                          ? 'Reassign employees before deleting'
                          : 'Delete designation'
                      }
                      aria-label={`Delete ${desig.name}`}
                      disabled={desig.employeeCount > 0}
                      onClick={() => setDeleteTarget(desig)}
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
            icon={<Award size={20} />}
            title="No matching designations"
            description="Adjust your search or filters, or create a new designation."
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
            Persistence: Designations and employee-to-designation mappings are stored in{' '}
            <b>PostgreSQL</b> via authenticated Admin APIs. Renames and department moves sync
            legacy <code>User.jobTitle</code>/<code>department</code> and pending{' '}
            <code>Invitation</code> columns atomically.
          </>
        ) : (
          <>
            Persistence disclosure: Running in <b>Demo mode</b>. Changes persist for this browser
            session only. Set <code>VITE_DATA_MODE=api</code> to persist records in PostgreSQL.
          </>
        )}
      </p>

      {modalState && (
        <DesignationModal
          mode={modalState.mode}
          designation={activeModalDesig}
          designations={designations}
          departments={departments}
          employees={employees}
          persistenceLabel={persistenceLabel}
          onSave={handleSave}
          onAssignEmployee={assignEmployeeDesignation}
          onClose={() => setModalState(null)}
        />
      )}

      {statusTarget && (
        <ConfirmModal
          title={`${statusTarget.status === 'Active' ? 'Deactivate' : 'Activate'} designation`}
          message={`Change "${statusTarget.name}" (${statusTarget.department}) status to ${statusTarget.status === 'Active' ? 'Inactive' : 'Active'}? Inactive designations cannot be chosen for new assignments while existing employees keep their current title.`}
          confirmLabel={statusTarget.status === 'Active' ? 'Mark Inactive' : 'Mark Active'}
          tone={statusTarget.status === 'Active' ? 'danger' : 'primary'}
          onConfirm={handleConfirmStatusToggle}
          onClose={() => setStatusTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete designation"
          message={`Permanently remove unused designation "${deleteTarget.name}" (${deleteTarget.code})${isApi ? ' from the database' : ' from this session'}?`}
          confirmLabel="Delete"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
