import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  FileEdit,
  Megaphone,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_TONES,
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_STATUS_OPTIONS,
} from '../../../seed/admin.seed';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import AnnouncementModal from '../components/AnnouncementModal';
import { useAdminStore } from '../services/adminStore';

function statusTone(status) {
  if (status === 'Published') return 'green';
  if (status === 'Archived') return 'red';
  return 'orange';
}

function priorityTone(priority) {
  if (priority === 'Urgent') return 'red';
  if (priority === 'High') return 'orange';
  return 'blue';
}

export default function AnnouncementsPage() {
  const {
    dataMode,
    announcements,
    departments,
    announcementsLoading,
    announcementsError,
    announcementCounts,
    announcementPermissions,
    announcementPagination,
    refreshAnnouncements,
    createAnnouncement,
    updateAnnouncement,
    togglePinAnnouncement,
    setAnnouncementStatus,
    deleteAnnouncement,
  } = useAdminStore();
  const { showToast } = useToast();
  const isApi = dataMode === 'api';
  const canCreate = !isApi || Boolean(announcementPermissions?.create);
  const canEdit = !isApi || Boolean(announcementPermissions?.edit);
  const canDelete = !isApi || Boolean(announcementPermissions?.delete);
  const isReadOnly = isApi && !canCreate && !canEdit && !canDelete;
  const persistenceLabel = isApi ? 'API / Database' : 'Session only';
  const persistenceTone = isApi ? 'green' : 'orange';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [modalState, setModalState] = useState(null); // { mode: 'create' | 'edit' | 'preview', announcement }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadApi = useCallback(() => {
    if (!isApi) return Promise.resolve(true);
    return refreshAnnouncements({
      search,
      category: categoryFilter,
      audience: audienceFilter,
      status: statusFilter,
      priority: priorityFilter,
      page,
      pageSize,
    });
  }, [isApi, refreshAnnouncements, search, categoryFilter, audienceFilter, statusFilter, priorityFilter, page, pageSize]);

  useEffect(() => {
    if (isApi) {
      loadApi();
    }
  }, [isApi, loadApi]);

  const todayKey = new Date().toISOString().slice(0, 10);

  const audienceOptions = useMemo(() => {
    const deptNames = (Array.isArray(departments) ? departments : [])
      .map((d) => (typeof d === 'string' ? d : d?.name))
      .filter(Boolean);
    return Array.from(new Set([...ANNOUNCEMENT_AUDIENCE_OPTIONS, ...deptNames]));
  }, [departments]);

  const counts = useMemo(
    () =>
      isApi && announcementCounts
        ? announcementCounts
        : {
            total: announcements.length,
            published: announcements.filter((a) => a.status === 'Published').length,
            pinned: announcements.filter((a) => a.pinned).length,
            drafts: announcements.filter((a) => a.status === 'Draft').length,
          },
    [isApi, announcementCounts, announcements]
  );

  const filtered = useMemo(() => {
    if (isApi) return announcements;
    const q = search.trim().toLowerCase();
    return [...announcements]
      .filter((a) => {
        if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
        if (audienceFilter !== 'all' && a.audience !== audienceFilter) return false;
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && (a.priority || 'Normal') !== priorityFilter) return false;
        if (!q) return true;
        return `${a.title} ${a.detail || a.content || ''} ${a.category} ${a.audience} ${a.status}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id);
  }, [isApi, announcements, search, categoryFilter, audienceFilter, statusFilter, priorityFilter]);

  function resetFilters() {
    setSearch('');
    setCategoryFilter('all');
    setAudienceFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setPage(1);
  }

  async function handleRefresh() {
    if (isApi) {
      const ok = await loadApi();
      if (ok) showToast('Announcements synced from PostgreSQL');
    } else {
      showToast('Announcements refreshed (session data)');
    }
  }

  async function handleSave(payload) {
    if (modalState?.mode === 'edit' && modalState.announcement) {
      await updateAnnouncement(modalState.announcement.id, payload);
    } else {
      await createAnnouncement(payload);
    }
    if (isApi) {
      await loadApi();
    }
  }

  async function handlePin(item) {
    try {
      await togglePinAnnouncement(item.id);
      if (isApi) await loadApi();
    } catch (err) {
      showToast(err.message || 'Could not update pin state');
    }
  }

  async function handleStatus(item, nextStatus) {
    try {
      await setAnnouncementStatus(item.id, nextStatus);
      if (isApi) await loadApi();
    } catch (err) {
      showToast(err.message || 'Could not update announcement status');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteAnnouncement(deleteTarget.id);
      if (isApi) await loadApi();
    } catch (err) {
      showToast(err.message || 'Could not delete announcement');
    } finally {
      setDeleteTarget(null);
    }
  }

  const totalPages = isApi ? Math.max(1, announcementPagination.totalPages || 1) : 1;
  const totalCount = isApi ? announcementPagination.total || 0 : filtered.length;

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Announcements"
        subtitle="Publish company updates, policies, and events — synced live with Admin Overview"
        badge={persistenceLabel}
        badgeTone={persistenceTone}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={announcementsLoading}
            >
              <RefreshCw size={15} className={announcementsLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            {canCreate && (
              <button
                type="button"
                className="btn"
                onClick={() => setModalState({ mode: 'create', announcement: null })}
              >
                <Plus size={15} />
                New announcement
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Announcement counts">
        <div className="admin-kpi-card">
          <StatCard
            label="Total announcements"
            value={counts.total}
            note="Across all statuses"
            icon={<Megaphone size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Published"
            value={counts.published}
            note="Visible on Admin Overview"
            icon={<CheckCircle2 size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Pinned"
            value={counts.pinned}
            note="Prioritized at the top"
            icon={<Pin size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Drafts"
            value={counts.drafts}
            note="Pending publication"
            icon={<FileEdit size={17} />}
          />
        </div>
      </section>

      {/* Main Directory Card */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>All announcements</h2>
            <small>
              {totalCount} matching {totalCount === 1 ? 'entry' : 'entries'}
            </small>
          </div>
          <div className="admin-badge-row">
            {isReadOnly && <Pill tone="blue">Read-only access</Pill>}
            <Pill tone={persistenceTone}>Persistence: {persistenceLabel}</Pill>
          </div>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search title or message…"
          filters={[
            {
              key: 'category',
              label: 'Filter by category',
              value: categoryFilter,
              onChange: (v) => {
                setCategoryFilter(v);
                setPage(1);
              },
              options: [
                { value: 'all', label: 'All categories' },
                ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: c })),
              ],
            },
            {
              key: 'priority',
              label: 'Filter by priority',
              value: priorityFilter,
              onChange: (v) => {
                setPriorityFilter(v);
                setPage(1);
              },
              options: [
                { value: 'all', label: 'All priorities' },
                ...ANNOUNCEMENT_PRIORITIES.map((p) => ({ value: p, label: p })),
              ],
            },
            {
              key: 'audience',
              label: 'Filter by audience',
              value: audienceFilter,
              onChange: (v) => {
                setAudienceFilter(v);
                setPage(1);
              },
              options: [
                { value: 'all', label: 'All audiences' },
                ...audienceOptions.map((a) => ({ value: a, label: a })),
              ],
            },
            {
              key: 'status',
              label: 'Filter by status',
              value: statusFilter,
              onChange: (v) => {
                setStatusFilter(v);
                setPage(1);
              },
              options: [
                { value: 'all', label: 'All statuses' },
                ...ANNOUNCEMENT_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
              ],
            },
          ]}
          onReset={resetFilters}
        />

        {isApi && announcementsError && (
          <p className="error-text" style={{ marginBottom: 12 }}>
            {announcementsError}
          </p>
        )}

        {announcementsLoading ? (
          <p className="muted" style={{ padding: '20px 0' }}>Loading announcements…</p>
        ) : filtered.length ? (
          <>
            <DataTable headers={['Announcement', 'Category', 'Priority', 'Audience', 'Schedule', 'Status', 'Actions']}>
              {filtered.map((item) => {
                const body = item.detail || item.content || '';
                const deleteDisabled = isApi && item.status !== 'Draft';
                return (
                  <tr key={item.id}>
                    <td style={{ maxWidth: 300 }}>
                      <b>
                        {item.pinned ? '📌 ' : ''}
                        {item.title}
                      </b>
                      <span className="admin-emp-sub">
                        {body.length > 90 ? `${body.slice(0, 90)}…` : body}
                      </span>
                    </td>
                    <td>
                      <Pill tone={ANNOUNCEMENT_CATEGORY_TONES[item.category] || 'blue'}>
                        {item.category}
                      </Pill>
                    </td>
                    <td>
                      <Pill tone={priorityTone(item.priority || 'Normal')}>
                        {item.priority || 'Normal'}
                      </Pill>
                    </td>
                    <td>{item.audience}</td>
                    <td>
                      <span className="admin-att-time">
                        {item.publishDate || '—'}
                        {item.expiryDate && <small>Expires: {item.expiryDate}</small>}
                      </span>
                    </td>
                    <td>
                      <div className="admin-badge-row">
                        <Pill tone={statusTone(item.status)}>{item.status}</Pill>
                        {(item.isExpired || (item.expiryDate && item.expiryDate < todayKey)) && (
                          <Pill tone="red">Expired</Pill>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="admin-icon-actions">
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="Preview announcement"
                          aria-label={`Preview ${item.title}`}
                          onClick={() => setModalState({ mode: 'preview', announcement: item })}
                        >
                          <Eye size={14} />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Edit announcement"
                            aria-label={`Edit ${item.title}`}
                            onClick={() => setModalState({ mode: 'edit', announcement: item })}
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title={item.pinned ? 'Unpin' : 'Pin to top'}
                            aria-label={`${item.pinned ? 'Unpin' : 'Pin'} ${item.title}`}
                            onClick={() => handlePin(item)}
                          >
                            {item.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                          </button>
                        )}
                        {canEdit && item.status !== 'Published' && (
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Publish"
                            aria-label={`Publish ${item.title}`}
                            onClick={() => handleStatus(item, 'Published')}
                          >
                            <Send size={14} />
                          </button>
                        )}
                        {canEdit && item.status !== 'Archived' && (
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Archive"
                            aria-label={`Archive ${item.title}`}
                            onClick={() => handleStatus(item, 'Archived')}
                          >
                            <Archive size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="admin-icon-btn danger"
                            title={
                              deleteDisabled
                                ? 'Only Draft announcements can be deleted. Archive to preserve history.'
                                : 'Delete announcement'
                            }
                            aria-label={`Delete ${item.title}`}
                            disabled={deleteDisabled}
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>

            {isApi && (
              <div className="admin-pagination">
                <div>
                  Page <b>{page}</b> of <b>{totalPages}</b> ({totalCount} total)
                </div>
                <div className="admin-pagination-controls">
                  <label htmlFor="annPageSize" className="muted">
                    Rows:
                  </label>
                  <select
                    id="annPageSize"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    {[10, 25, 50].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="admin-page-btn"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="admin-page-btn"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : isApi && announcementsError ? (
          <EmptyState
            icon={<Megaphone size={20} />}
            title={
              /forbidden|permission|unauthorized|denied/i.test(announcementsError)
                ? 'Access restricted'
                : 'Unable to load announcements'
            }
            description={announcementsError}
            action={
              <button type="button" className="btn secondary small" onClick={handleRefresh}>
                <RefreshCw size={14} />
                Retry
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={<Megaphone size={20} />}
            title="No matching announcements"
            description="Adjust your search or filters, or create a new announcement."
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
            Persistence: Announcements are stored in <b>PostgreSQL</b> via RBAC-protected Admin
            APIs (<code>Announcements:*</code>) and every mutation is recorded in the append-only{' '}
            <code>AuditLog</code>. Published and archived notices are preserved and cannot be
            deleted.
          </>
        ) : (
          <>
            Persistence notice: Running in <b>Demo mode</b>. Announcements are stored in browser
            session state only.
          </>
        )}
      </p>

      {modalState && (
        <AnnouncementModal
          mode={modalState.mode}
          announcement={modalState.announcement}
          audienceOptions={audienceOptions}
          persistenceLabel={persistenceLabel}
          onSave={handleSave}
          onClose={() => setModalState(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete announcement"
          message={`Are you sure you want to permanently remove "${deleteTarget.title}"${isApi ? ' from the database' : ' from this session'}?`}
          confirmLabel="Delete"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
