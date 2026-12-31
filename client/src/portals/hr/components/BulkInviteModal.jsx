import { useState } from 'react';
import { BRAND } from '../../../config/brand';
import { ENV } from '../../../config/env';
import { downloadInviteTemplate, parseInviteSpreadsheet } from '../../../utils/spreadsheet';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';

export default function BulkInviteModal({ onClose }) {
  const { invitations, createInvitationRecord, bulkCreateInvitations } = useWorkspace();
  const { showToast } = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [validRows, setValidRows] = useState([]);
  const [issues, setIssues] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setLoading(true);
    setError('');
    try {
      const parsed = await parseInviteSpreadsheet(file, invitations);
      setValidRows(parsed.validRows);
      setIssues(parsed.issues);
    } catch (err) {
      setValidRows([]);
      setIssues([]);
      setError(err.message || 'Could not read this file');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (!validRows.length) {
      showToast('Upload a valid Excel or CSV file first');
      return;
    }

    try {
      let created = [];
      if (ENV.DATA_MODE === 'api' && selectedFile) {
        created = await bulkCreateInvitations(selectedFile);
      } else {
        created = await Promise.all(
          validRows.map((r) => createInvitationRecord(r.email, r.access))
        );
      }

      onClose();

      const recipients = created.map((x) => x.email).join(',');
      const subject = encodeURIComponent(`You are invited to join ${BRAND.NAME}`);
      const body = encodeURIComponent(
        `You have been invited to join the ${BRAND.NAME} workspace.\n\n${created
          .map((x) => `${x.email} — ${x.access}\n${x.link}`)
          .join('\n\n')}`
      );
      showToast(`${created.length} invitation(s) created. Opening your email app.`);
      window.location.href = `mailto:?bcc=${encodeURIComponent(recipients)}&subject=${subject}&body=${body}`;
    } catch (err) {
      showToast(err.message || 'Bulk invite failed');
    }
  }

  return (
    <Modal title="Bulk invite from Excel" onClose={onClose}>
      <p className="muted" style={{ marginTop: -8 }}>
        Upload an Excel (.xlsx, .xls) or CSV file. No manual email entry needed.
      </p>

      <div className="dropzone">
        <div style={{ fontSize: 28 }}>📄</div>
        <b>Choose employee list file</b>
        <p className="muted" style={{ fontSize: 12, margin: '4px 0 10px' }}>
          Supported: .xlsx, .xls, .csv
        </p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} />
      </div>

      <p className="muted" style={{ fontSize: 12 }}>
        Required column: <b>email</b>. Optional column: <b>access</b> (employee/hr/admin).
      </p>

      <button type="button" className="btn secondary small" onClick={downloadInviteTemplate}>
        ↓ Download Excel-compatible template
      </button>

      {loading && <p className="muted">Reading file…</p>}
      {error && <p className="error-text">{error}</p>}

      {validRows.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <Pill tone="green">{validRows.length} valid invitation(s) ready</Pill>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table className="table" style={{ minWidth: 320 }}>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Access</th>
                </tr>
              </thead>
              <tbody>
                {validRows.slice(0, 5).map((r) => (
                  <tr key={r.email}>
                    <td>{r.email}</td>
                    <td>{r.access}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {validRows.length > 5 && <p className="muted">{validRows.length - 5} more rows…</p>}
        </div>
      )}

      {issues.length > 0 && (
        <p className="warn-text">
          {issues.length} row(s) skipped: {issues.slice(0, 3).join('; ')}
        </p>
      )}

      <div className="modal-actions">
        <button type="button" className="btn secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn" onClick={handleSubmit} disabled={!validRows.length}>
          Create invitations
        </button>
      </div>
    </Modal>
  );
}
