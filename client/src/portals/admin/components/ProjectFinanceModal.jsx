import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Trash2, Upload } from 'lucide-react';
import { MILESTONE_LABELS } from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import { useAuth } from '../../../context/AuthContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import Modal from '../../../components/ui/Modal';
import ProgressBar from '../../../components/ui/ProgressBar';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import {
  deleteProjectDocumentApi,
  downloadProjectDocumentBlob,
  fetchProjectDocuments,
  isApiMode,
  uploadProjectDocumentApi,
} from '../services/adminApi';
import { useAdminStore } from '../services/adminStore';

export default function ProjectFinanceModal({ projectId, onClose }) {
  const { projects, tasks, updateProjectMilestone: workspaceUpdateMilestone } = useWorkspace();
  const { token } = useAuth();
  const { showToast } = useToast();
  const store = useAdminStoreOptional();
  const isApi = isApiMode();

  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [docsLoading, setDocsLoading] = useState(false);
  const [apiDocs, setApiDocs] = useState([]);
  const [storageNotice, setStorageNotice] = useState('');
  const [milestoneId, setMilestoneId] = useState('');

  const project = projects.find((p) => p.id === projectId);

  const loadDocuments = useCallback(async () => {
    if (!isApi || !token || !projectId) return;
    setDocsLoading(true);
    try {
      const res = await fetchProjectDocuments(projectId, token);
      setApiDocs(Array.isArray(res?.documents) ? res.documents : []);
      if (res?.storageNotice) setStorageNotice(res.storageNotice);
    } catch (err) {
      setUploadError(err.message || 'Unable to load project documents.');
    } finally {
      setDocsLoading(false);
    }
  }, [isApi, token, projectId]);

  useEffect(() => {
    if (isApi) {
      loadDocuments();
    }
  }, [isApi, loadDocuments]);

  if (!project) return null;

  const attachedDemoDoc = store?.projectDocs?.[project.id] || null;
  const handleMilestoneChange = store?.updateProjectMilestone || workspaceUpdateMilestone;

  const sumBy = (fn) => project.m.filter(fn).reduce((a, m) => a + m.amount, 0);
  const total = sumBy(() => true);
  const received = sumBy((m) => m.status === 'Paid');
  const overdue = sumBy((m) => m.status === 'Overdue');
  const pct = total ? Math.round((received / total) * 100) : 0;
  const linkedTasks = tasks.filter((t) => project.t.includes(t.id));

  const financeCards = [
    { label: 'Project value', val: total, color: 'var(--ink)' },
    { label: 'Money received', val: received, color: 'var(--green)' },
    { label: 'Still to receive', val: total - received, color: 'var(--orange)' },
    { label: 'Late (part of still to receive)', val: overdue, color: 'var(--red)' },
  ];

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File must be smaller than 10 MB.');
      return;
    }
    setUploadError('');

    if (isApi && token) {
      setUploading(true);
      try {
        await uploadProjectDocumentApi(project.id, file, milestoneId || null, token);
        showToast(`Uploaded "${file.name}"`);
        setMilestoneId('');
        await loadDocuments();
      } catch (err) {
        setUploadError(err.message || 'Upload failed.');
      } finally {
        setUploading(false);
      }
      return;
    }

    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    if (store?.attachProjectDocument) {
      store.attachProjectDocument(project.id, {
        name: file.name,
        sizeLabel,
        attachedAt: new Date().toLocaleString('en-IN'),
      });
    }
  }

  async function handleDownload(doc) {
    try {
      await downloadProjectDocumentBlob(doc.id, doc.originalName || doc.name, token);
    } catch (err) {
      showToast(err.message || 'Could not download document.');
    }
  }

  async function handleDelete(doc) {
    try {
      await deleteProjectDocumentApi(doc.id, token);
      showToast(`Deleted "${doc.originalName || doc.name}"`);
      await loadDocuments();
    } catch (err) {
      showToast(err.message || 'Could not delete document.');
    }
  }

  return (
    <Modal title={project.n} wide onClose={onClose}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: 10,
        }}
      >
        {financeCards.map((c) => (
          <div className="card" style={{ padding: 12 }} key={c.label}>
            <div className="muted" style={{ fontSize: 12 }}>
              {c.label}
            </div>
            <b style={{ fontSize: 19, color: c.color }}>{formatINR(c.val)}</b>
          </div>
        ))}
      </div>

      <p style={{ marginBottom: 4 }}>
        <b>{pct}% received</b>
      </p>
      <ProgressBar percent={pct} />

      <h3 style={{ marginTop: 18 }}>Payment schedule (from {project.doc.toLowerCase()})</h3>
      <DataTable headers={['Payment stage', 'Amount', 'What is the position?']}>
        {project.m.map((m) => (
          <tr key={m.id}>
            <td>{m.title}</td>
            <td>{formatINR(m.amount)}</td>
            <td>
              <select
                aria-label={`Status of ${m.title}`}
                value={m.status}
                onChange={(e) => handleMilestoneChange(project.id, m.id, e.target.value)}
              >
                {Object.entries(MILESTONE_LABELS).map(([val, text]) => (
                  <option key={val} value={val}>
                    {text}
                  </option>
                ))}
              </select>
            </td>
          </tr>
        ))}
      </DataTable>

      <div style={{ marginTop: 16 }}>
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>Project documents</h3>
          <Pill tone={isApi ? 'green' : 'orange'}>
            {isApi ? 'API / Database' : 'Session only'}
          </Pill>
        </div>

        <div className="admin-form-grid" style={{ alignItems: 'end', marginBottom: 8 }}>
          {isApi && (
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor={`projMs-${project.id}`}>Link to milestone (optional)</label>
              <select
                id={`projMs-${project.id}`}
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                disabled={uploading}
              >
                <option value="">Entire project</option>
                {project.m.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`projDoc-${project.id}`}>
              <Upload size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
              {uploading
                ? 'Uploading…'
                : `Upload ${project.doc.toLowerCase()} (PDF/DOC/DOCX/PNG/JPG, max 10 MB)`}
            </label>
            <input
              id={`projDoc-${project.id}`}
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              onChange={handleFileChange}
              disabled={uploading}
            />
          </div>
        </div>

        {uploadError && (
          <p className="error-text" style={{ marginTop: 6 }}>
            {uploadError}
          </p>
        )}

        {isApi ? (
          <>
            {docsLoading ? (
              <p className="muted" style={{ fontSize: 12 }}>Loading documents…</p>
            ) : apiDocs.length ? (
              <DataTable headers={['File', 'Milestone', 'Size', 'Uploaded by', 'Date', 'Actions']}>
                {apiDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <FileText size={13} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                      <b>{doc.originalName}</b>
                    </td>
                    <td className="muted">{doc.milestoneTitle || 'Project'}</td>
                    <td>{doc.sizeLabel}</td>
                    <td>{doc.uploadedByName}</td>
                    <td>{doc.attachedAt}</td>
                    <td>
                      <div className="admin-icon-actions">
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="Download document"
                          aria-label={`Download ${doc.originalName}`}
                          onClick={() => handleDownload(doc)}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          title="Delete document"
                          aria-label={`Delete ${doc.originalName}`}
                          onClick={() => handleDelete(doc)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <p className="muted" style={{ fontSize: 12 }}>
                No documents uploaded for this project yet.
              </p>
            )}
            {storageNotice && (
              <p className="muted" style={{ fontSize: 11, marginTop: 6 }}>
                Storage note: {storageNotice}
              </p>
            )}
          </>
        ) : (
          attachedDemoDoc && (
            <p style={{ marginTop: 8, fontSize: 12 }}>
              <Pill tone="orange">Session only</Pill>{' '}
              <b>{attachedDemoDoc.name}</b> ({attachedDemoDoc.sizeLabel}) ·{' '}
              <span className="muted">
                {attachedDemoDoc.attachedAt} — demo session metadata only
              </span>
            </p>
          )
        )}
      </div>

      <h3>Tasks</h3>
      {linkedTasks.length ? (
        linkedTasks.map((t) => (
          <p key={t.id} style={{ margin: '6px 0' }}>
            {t.title} · <span className="muted">{t.status}</span>
          </p>
        ))
      ) : (
        <p className="muted">No tasks linked.</p>
      )}

      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

function useAdminStoreOptional() {
  try {
    return useAdminStore();
  } catch {
    return null;
  }
}
