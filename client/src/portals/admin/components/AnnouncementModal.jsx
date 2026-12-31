import { useState } from 'react';
import {
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_TONES,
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
  onSave,
  onClose,
}) {
  const isPreview = mode === 'preview';
  const isEdit = mode === 'edit' && Boolean(announcement);

  const [form, setForm] = useState({
    title: announcement?.title || '',
    detail: announcement?.detail || '',
    category: announcement?.category || 'General',
    audience: announcement?.audience || 'All',
    status: announcement?.status || 'Draft',
    pinned: Boolean(announcement?.pinned),
    publishDate: announcement?.publishDate || new Date().toISOString().slice(0, 10),
    expiryDate: announcement?.expiryDate || '',
  });
  const [errors, setErrors] = useState({});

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
    if (!form.title.trim() || form.title.trim().length < 3) {
      next.title = 'Title must be at least 3 characters.';
    }
    if (!form.detail.trim() || form.detail.trim().length < 10) {
      next.detail = 'Message must be at least 10 characters.';
    }
    if (form.expiryDate && form.publishDate && form.expiryDate < form.publishDate) {
      next.expiryDate = 'Expiry date cannot be earlier than publish date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      title: form.title.trim(),
      detail: form.detail.trim(),
    });
    onClose();
  }

  if (isPreview && announcement) {
    return (
      <Modal title="Announcement preview" wide onClose={onClose}>
        <div className="admin-leave-meta-box">
          <div className="admin-badge-row" style={{ marginBottom: 10 }}>
            <Pill tone={ANNOUNCEMENT_CATEGORY_TONES[announcement.category] || 'blue'}>
              {announcement.category}
            </Pill>
            <Pill tone={statusTone(announcement.status)}>{announcement.status}</Pill>
            <Pill tone="blue">Audience: {announcement.audience}</Pill>
            {announcement.pinned && <Pill tone="orange">Pinned</Pill>}
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18 }}>{announcement.title}</h3>
          <p style={{ margin: '0 0 12px', lineHeight: 1.6 }}>{announcement.detail}</p>
          <div className="admin-detail-row">
            <span>Author</span>
            <b>{announcement.author || 'Admin'}</b>
          </div>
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
            <b>Session only (not saved to database)</b>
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
        <div className="field">
          <label htmlFor="annTitle">Title *</label>
          <input
            id="annTitle"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="e.g. Quarterly Town Hall Meeting"
            className={errors.title ? 'admin-input-error' : ''}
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
            >
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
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
            >
              {ANNOUNCEMENT_AUDIENCE_OPTIONS.map((aud) => (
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
            >
              {ANNOUNCEMENT_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ justifyContent: 'center' }}>
            <label
              htmlFor="annPinned"
              style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 18 }}
            >
              <input
                id="annPinned"
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => updateField('pinned', e.target.checked)}
                style={{ width: 16, height: 16 }}
              />
              Pin announcement to top
            </label>
          </div>

          <div className="field">
            <label htmlFor="annPublish">Publish date</label>
            <input
              id="annPublish"
              type="date"
              value={form.publishDate}
              onChange={(e) => updateField('publishDate', e.target.value)}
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
            />
            {errors.expiryDate && <span className="error-text">{errors.expiryDate}</span>}
          </div>
        </div>

        <p className="warn-text" style={{ margin: '4px 0 0' }}>
          Persistence note: Announcements are stored in session state only until an Announcement
          model is approved in the database schema.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn">
            {isEdit ? 'Save changes' : 'Create announcement'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
