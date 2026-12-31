import { useMemo, useState } from 'react';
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
  Send,
  Trash2,
} from 'lucide-react';
import {
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_TONES,
  ANNOUNCEMENT_STATUS_OPTIONS,
} from '../../../seed/admin.seed';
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

export default function AnnouncementsPage() {
  const {
    announcements,
    createAnnouncement,
    updateAnnouncement,
    togglePinAnnouncement,
    setAnnouncementStatus,
    deleteAnnouncement,
  } = useAdminStore();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalState, setModalState] = useState(null); // { mode: 'create' | 'edit' | 'preview', announcement }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const counts = useMemo(
    () => ({
      total: announcements.length,
      published: announcements.filter((a) => a.status === 'Published').length,
      pinned: announcements.filter((a) => a.pinned).length,
      drafts: announcements.filter((a) => a.status === 'Draft').length,
    }),
    [announcements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...announcements]
      .filter((a) => {
        if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
        if (audienceFilter !== 'all' && a.audience !== audienceFilter) return false;
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return `${a.title} ${a.detail} ${a.category} ${a.audience} ${a.status}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id);
  }, [announcements, search, categoryFilter, audienceFilter, statusFilter]);

  function resetFilters() {
    setSearch('');
    setCategoryFilter('all');
    setAudienceFilter('all');
    setStatusFilter('all');
  }

  function handleSave(payload) {
    if (modalState?.mode === 'edit' && modalState.announcement) {
      updateAnnouncement(modalState.announcement.id, payload);
    } else {
      createAnnouncement(payload);
    }
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    deleteAnnouncement(deleteTarget.id);
    setDeleteTarget(null);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Announcements"
        subtitle="Publish company updates, policies, and events — synced live with Admin Overview"
        badge="Session only"
        badgeTone="orange"
        actions={
          <button
            type="button"
            className="btn"
            onClick={() => setModalState({ mode: 'create', announcement: null })}
          >
            <Plus size={15} />
            New announcement
          </button>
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
              {filtered.length} matching {filtered.length === 1 ? 'entry' : 'entries'}
            </small>
          </div>
          <Pill tone="orange">Session-only storage</Pill>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search title or message…"
          filters={[
            {
              key: 'category',
              label: 'Filter by category',
              value: categoryFilter,
              onChange: setCategoryFilter,
              options: [
                { value: 'all', label: 'All categories' },
                ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: c })),
              ],
            },
            {
              key: 'audience',
              label: 'Filter by audience',
              value: audienceFilter,
              onChange: setAudienceFilter,
              options: [
                { value: 'all', label: 'All audiences' },
                ...ANNOUNCEMENT_AUDIENCE_OPTIONS.map((a) => ({ value: a, label: a })),
              ],
            },
            {
              key: 'status',
              label: 'Filter by status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'all', label: 'All statuses' },
                ...ANNOUNCEMENT_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
              ],
            },
          ]}
          onReset={resetFilters}
        />

        {filtered.length ? (
          <DataTable headers={['Announcement', 'Category', 'Audience', 'Schedule', 'Status', 'Actions']}>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td style={{ maxWidth: 320 }}>
                  <b>
                    {item.pinned ? '📌 ' : ''}
                    {item.title}
                  </b>
                  <span className="admin-emp-sub">
                    {item.detail.length > 90 ? `${item.detail.slice(0, 90)}…` : item.detail}
                  </span>
                </td>
                <td>
                  <Pill tone={ANNOUNCEMENT_CATEGORY_TONES[item.category] || 'blue'}>
                    {item.category}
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
                  <Pill tone={statusTone(item.status)}>{item.status}</Pill>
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
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title="Edit announcement"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => setModalState({ mode: 'edit', announcement: item })}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      title={item.pinned ? 'Unpin' : 'Pin to top'}
                      aria-label={`${item.pinned ? 'Unpin' : 'Pin'} ${item.title}`}
                      onClick={() => togglePinAnnouncement(item.id)}
                    >
                      {item.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                    </button>
                    {item.status !== 'Published' && (
                      <button
                        type="button"
                        className="admin-icon-btn"
                        title="Publish"
                        aria-label={`Publish ${item.title}`}
                        onClick={() => setAnnouncementStatus(item.id, 'Published')}
                      >
                        <Send size={14} />
                      </button>
                    )}
                    {item.status !== 'Archived' && (
                      <button
                        type="button"
                        className="admin-icon-btn"
                        title="Archive"
                        aria-label={`Archive ${item.title}`}
                        onClick={() => setAnnouncementStatus(item.id, 'Archived')}
                      >
                        <Archive size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-icon-btn danger"
                      title="Delete announcement"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => setDeleteTarget(item)}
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
        Persistence notice: Announcements are currently stored in browser session state only and are
        not saved to PostgreSQL. They reset on full page reload until an Announcement model is
        approved in <code>schema.prisma</code>.
      </p>

      {modalState && (
        <AnnouncementModal
          mode={modalState.mode}
          announcement={modalState.announcement}
          onSave={handleSave}
          onClose={() => setModalState(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete announcement"
          message={`Are you sure you want to permanently remove "${deleteTarget.title}" from this session?`}
          confirmLabel="Delete"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
