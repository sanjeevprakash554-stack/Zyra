import { useState } from 'react';
import {
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_TONES,
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_STATUS_OPTIONS,
} from '../../../seed/admin.seed';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';

function statusTone(status) {
  if (status === 'Published') return 'green';
  if (status === 'Archived') return 'red';
  return 'orange';
}

export default function AnnouncementModal({
  mode = 'create',
  announcement = null,
  audienceOptions = ANNOUNCEMENT_AUDIENCE_OPTIONS,
  persistenceLabel = 'Session only',
  onSave,
  onClose,
}) {
  const isPreview = mode === 'preview';
  const isEdit = mode === 'edit' && Boolean(announcement);
  const isApi = persistenceLabel === 'API / Database';
  const todayKey = new Date().toISOString().slice(0, 10);
  const isPreviewExpired = Boolean(
    announcement?.isExpired ?? (announcement?.expiryDate && announcement.expiryDate < todayKey)
  );

  const statusOptions =
    isApi && isEdit && announcement.status !== 'Draft'
      ? ANNOUNCEMENT_STATUS_OPTIONS.filter((s) => s !== 'Draft')
      : ANNOUNCEMENT_STATUS_OPTIONS;

  const [form, setForm] = useState({
    title: announcement?.title || '',
    detail: announcement?.detail || announcement?.content || '',
    category: announcement?.category || 'General',
    audience: announcement?.audience || 'All',
    priority: announcement?.priority || 'Normal',
    status: announcement?.status || 'Draft',
    pinned: Boolean(announcement?.pinned),
    publishDate: announcement?.publishDate || new Date().toISOString().slice(0, 10),
    expiryDate: announcement?.expiryDate || '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || errors.form) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        delete next.form;
        return next;
      });
    }
  }

  function validate() {
    const next = {};
    const cleanTitle = form.title.trim();
    const cleanDetail = form.detail.trim();
    if (!cleanTitle || cleanTitle.length < 3) {
      next.title = 'Title must be at least 3 characters.';
    } else if (cleanTitle.length > 160) {
      next.title = 'Title must not exceed 160 characters.';
    }
    if (!cleanDetail || cleanDetail.length < 10) {
      next.detail = 'Message must be at least 10 characters.';
    } else if (cleanDetail.length > 5000) {
      next.detail = 'Message must not exceed 5000 characters.';
    }
    if (form.expiryDate && form.publishDate && form.expiryDate < form.publishDate) {
      next.expiryDate = 'Expiry date cannot be earlier than publish date.';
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
        title: form.title.trim(),
        detail: form.detail.trim(),
        content: form.detail.trim(),
      });
      onClose();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err.message || 'Could not save announcement.',
      }));
    } finally {
      setSubmitting(false);
    }
  }

  if (isPreview && announcement) {
    return (
      <Modal title="Announcement preview" wide onClose={onClose}>
        <div className="admin-leave-meta-box">
          <div className="admin-badge-row" style={{ marginBottom: 10 }}>
            <Pill tone={ANNOUNCEMENT_CATEGORY_TONES[announcement.category] || 'blue'}>
              {announcement.category}
            </Pill>
            <Pill tone={announcement.priority === 'Urgent' ? 'red' : announcement.priority === 'High' ? 'orange' : 'blue'}>
              Priority: {announcement.priority || 'Normal'}
            </Pill>
            <Pill tone={statusTone(announcement.status)}>{announcement.status}</Pill>
            {isPreviewExpired && <Pill tone="red">Expired</Pill>}
            <Pill tone="blue">Audience: {announcement.audience}</Pill>
            {announcement.pinned && <Pill tone="orange">Pinned</Pill>}
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18 }}>{announcement.title}</h3>
          <p style={{ margin: '0 0 12px', lineHeight: 1.6 }}>
            {announcement.detail || announcement.content}
          </p>
          <div className="admin-detail-row">
            <span>Created by</span>
            <b>{announcement.createdByName || announcement.author || 'Admin'}</b>
          </div>
          {announcement.updatedByName && (
            <div className="admin-detail-row">
              <span>Last updated by</span>
              <b>{announcement.updatedByName}</b>
            </div>
          )}
          <div className="admin-detail-row">
            <span>Publish date</span>
            <b>{announcement.publishDate || '—'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Expiry date</span>
            <b>{announcement.expiryDate || 'No expiry'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Persistence</span>
            <b>{persistenceLabel}</b>
          </div>
        </div>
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
      title={isEdit ? 'Edit announcement' : 'Create announcement'}
      wide
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="error-text" style={{ marginTop: -4, marginBottom: 12 }}>
            {errors.form}
          </p>
        )}

        <div className="field">
          <label htmlFor="annTitle">Title *</label>
          <input
            id="annTitle"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="e.g. Quarterly Town Hall Meeting"
            className={errors.title ? 'admin-input-error' : ''}
            disabled={submitting}
          />
          {errors.title && <span className="error-text">{errors.title}</span>}
        </div>

        <div className="field">
          <label htmlFor="annDetail">Message *</label>
          <textarea
            id="annDetail"
            value={form.detail}
            onChange={(e) => updateField('detail', e.target.value)}
            placeholder="Write the announcement message for your organisation…"
            style={{ minHeight: 100 }}
            className={errors.detail ? 'admin-input-error' : ''}
            disabled={submitting}
          />
          {errors.detail && <span className="error-text">{errors.detail}</span>}
        </div>

        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="annCategory">Category</label>
            <select
              id="annCategory"
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              disabled={submitting}
            >
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="annPriority">Priority</label>
            <select
              id="annPriority"
              value={form.priority}
              onChange={(e) => updateField('priority', e.target.value)}
              disabled={submitting}
            >
              {ANNOUNCEMENT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="annAudience">Target audience</label>
            <select
              id="annAudience"
              value={form.audience}
              onChange={(e) => updateField('audience', e.target.value)}
              disabled={submitting}
            >
              {audienceOptions.map((aud) => (
                <option key={aud} value={aud}>
                  {aud}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="annStatus">Status</label>
            <select
              id="annStatus"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
              disabled={submitting}
            >
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="annPublish">Publish date</label>
            <input
              id="annPublish"
              type="date"
              value={form.publishDate}
              onChange={(e) => updateField('publishDate', e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="field">
            <label htmlFor="annExpiry">Expiry date (optional)</label>
            <input
              id="annExpiry"
              type="date"
              value={form.expiryDate}
              onChange={(e) => updateField('expiryDate', e.target.value)}
              className={errors.expiryDate ? 'admin-input-error' : ''}
              disabled={submitting}
            />
            {errors.expiryDate && <span className="error-text">{errors.expiryDate}</span>}
          </div>

          <div className="field admin-form-span-2">
            <label
              htmlFor="annPinned"
              style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
            >
              <input
                id="annPinned"
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => updateField('pinned', e.target.checked)}
                style={{ width: 16, height: 16 }}
                disabled={submitting}
              />
              Pin announcement to top
            </label>
          </div>
        </div>

        <p className={isApi ? 'muted' : 'warn-text'} style={{ fontSize: 12, margin: '4px 0 0' }}>
          {isApi
            ? 'Changes are persisted in PostgreSQL and recorded in Audit Logs.'
            : 'Running in Demo mode — announcements are stored in session state only.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create announcement'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
