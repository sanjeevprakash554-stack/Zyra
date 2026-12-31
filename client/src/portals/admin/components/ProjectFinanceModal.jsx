import { useState } from 'react';
import { MILESTONE_LABELS } from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import Modal from '../../../components/ui/Modal';
import ProgressBar from '../../../components/ui/ProgressBar';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import { useAdminStore } from '../services/adminStore';

export default function ProjectFinanceModal({ projectId, onClose }) {
  const { projects, tasks, updateProjectMilestone: workspaceUpdateMilestone } = useWorkspace();
  const store = useAdminStoreOptional();
  const [uploadError, setUploadError] = useState('');

  const project = projects.find((p) => p.id === projectId);
  if (!project) return null;

  const attachedDoc = store?.projectDocs?.[project.id] || null;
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

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File must be smaller than 10 MB.');
      return;
    }
    setUploadError('');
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

      <div style={{ marginTop: 14 }}>
        <label className="muted" htmlFor={`projDoc-${project.id}`} style={{ display: 'block', marginBottom: 6 }}>
          Attach {project.doc.toLowerCase()} (max 10 MB):
        </label>
        <input
          id={`projDoc-${project.id}`}
          type="file"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
          onChange={handleFileChange}
        />
        {uploadError && (
          <p className="error-text" style={{ marginTop: 6 }}>
            {uploadError}
          </p>
        )}
        {attachedDoc && (
          <p style={{ marginTop: 8, fontSize: 12 }}>
            <Pill tone="orange">Session only</Pill>{' '}
            <b>{attachedDoc.name}</b> ({attachedDoc.sizeLabel}) ·{' '}
            <span className="muted">
              {attachedDoc.attachedAt} — metadata stored in session only (not uploaded to server)
            </span>
          </p>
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
