import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Landmark,
  Paperclip,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import { ROLES } from '../../config/roles';
import { MODULES_DOCS_SEED } from '../../seed/shared.seed';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';

const COMPANY_RULES = [
  'Standard working day is 8 hours; log check-in and check-out on the Attendance page.',
  'Submit leave requests in advance except for medical emergencies.',
  'Keep customer and company records confidential under NDA guidelines.',
  'Use HR Helpdesk for complaints, salary queries, or official letter requests.',
];

const DOC_PLACEHOLDERS = {
  'ID Proof': 'Document title (e.g. Aadhaar Card, Passport)',
  Resume: 'Document title (e.g. Updated Resume 2026)',
  Certificate: 'Document title (e.g. Degree / Course Certificate)',
  'Bank Details': 'Document title (e.g. Cancelled Cheque / Passbook)',
  'Offer Letter': 'Document title (e.g. Signed Offer Letter)',
  Other: 'Document title (e.g. Address Proof, Relieving Letter)',
};

export default function ModulesDocsPage() {
  const { user, role } = useAuth();
  const {
    employees,
    documents,
    onboardingTasks,
    uploadDocument,
    verifyDocument,
    deleteDocument,
    toggleOnboardingTask,
    acceptPolicies,
    saveBankDetails,
  } = useWorkspace();
  const { showToast } = useToast();

  const isHrOrAdmin = role === ROLES.HR || role === ROLES.ADMIN;
  const activeEmployees = employees.filter((e) => e.status !== 'Invited');
  const defaultEmployee =
    activeEmployees.find((e) => e.id === user?.id || e.name === user?.fullName) ||
    activeEmployees[0];

  const [selectedEmpId, setSelectedEmpId] = useState(() => String(defaultEmployee?.id || 1));
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('ID Proof');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');

  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [panNumber, setPanNumber] = useState('');

  useEffect(() => {
    if (!isHrOrAdmin && defaultEmployee?.id) {
      setSelectedEmpId(String(defaultEmployee.id));
    }
  }, [isHrOrAdmin, defaultEmployee?.id]);

  const rows = MODULES_DOCS_SEED[role] || [];
  if (role !== ROLES.HR) {
    return (
      <div>
        <div className="welcome">
          <div>
            <h1>Modules &amp; documents</h1>
            <div className="muted">What each module in your portal works from</div>
          </div>
        </div>

        <div className="card">
          <DataTable headers={['Module', 'Documents', 'What it takes from them']}>
            {rows.map(([mod, docs, detail]) => (
              <tr key={mod}>
                <td>
                  <b>{mod}</b>
                </td>
                <td>{docs}</td>
                <td>{detail}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      </div>
    );
  }

  const targetEmployee = isHrOrAdmin
    ? activeEmployees.find((e) => String(e.id) === String(selectedEmpId)) || defaultEmployee
    : defaultEmployee;

  const targetId = targetEmployee?.id || 1;
  const targetDocs = documents.filter(
    (d) => d.userId === targetId || d.employeeName === targetEmployee?.name
  );
  const targetTasks = onboardingTasks.filter((t) => t.userId === targetId);

  useEffect(() => {
    setBankName(targetEmployee?.bankName || '');
    setBankAccountNumber(targetEmployee?.bankAccountNumber || '');
    setIfscCode(targetEmployee?.ifscCode || '');
    setPanNumber(targetEmployee?.panNumber || '');
  }, [
    targetEmployee?.id,
    targetEmployee?.bankName,
    targetEmployee?.bankAccountNumber,
    targetEmployee?.ifscCode,
    targetEmployee?.panNumber,
  ]);

  const completedCount = targetTasks.filter((t) => {
    if (t.category === 'Identity' && targetEmployee?.employeeCode) return true;
    if (t.category === 'Rules' && targetEmployee?.policiesAcceptedAt) return true;
    return t.completed;
  }).length;

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (!docTitle.trim()) setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setFileUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (docType === 'Bank Details') {
      if (!bankName.trim() || !bankAccountNumber.trim() || !ifscCode.trim()) {
        showToast('Enter bank name, account number, and IFSC code');
        return;
      }
      await saveBankDetails(targetId, {
        bankName,
        bankAccountNumber,
        ifscCode,
        panNumber,
      });
      const masked = bankAccountNumber.trim().slice(-4);
      const summaryTitle =
        docTitle.trim() || `${bankName.trim()} · A/C ••••${masked} · IFSC ${ifscCode.trim().toUpperCase()}`;
      await uploadDocument({
        userId: targetId,
        title: summaryTitle,
        docType: 'Bank Details',
        fileName: fileName || 'bank_pan_record.pdf',
        fileUrl,
      });
      setDocTitle('');
      setFileName('');
      setFileUrl('');
      return;
    }

    if (!docTitle.trim()) {
      showToast('Enter a document title');
      return;
    }
    await uploadDocument({
      userId: targetId,
      title: docTitle.trim(),
      docType,
      fileName: fileName || `${docTitle.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileUrl,
    });
    setDocTitle('');
    setFileName('');
    setFileUrl('');
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>{isHrOrAdmin ? 'Onboarding & company rules' : 'Onboarding, documents & rules'}</h1>
          <div className="muted">
            {isHrOrAdmin
              ? 'Review employee onboarding checklists, verify uploaded documents, and share company rules.'
              : 'Your Employee ID, personal document vault, company rules, and portal reference.'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {isHrOrAdmin && activeEmployees.length > 0 && (
            <select
              value={String(targetId)}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              style={{
                border: '1px solid var(--line)',
                background: 'var(--panel)',
                borderRadius: 'var(--radius-sm)',
                padding: '8px 12px',
              }}
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode || '—'})
                </option>
              ))}
            </select>
          )}
          {targetEmployee?.employeeCode && (
            <Pill tone="blue">Employee ID: {targetEmployee.employeeCode}</Pill>
          )}
        </div>
      </div>

      <div className="grid two" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="section-head">
            <h2>{isHrOrAdmin ? `${targetEmployee?.name || 'Employee'} · Checklist` : 'My onboarding checklist'}</h2>
            <Pill tone={completedCount === targetTasks.length && targetTasks.length ? 'green' : 'blue'}>
              {completedCount}/{targetTasks.length || 0} done
            </Pill>
          </div>
          {targetTasks.length ? (
            targetTasks.map((task) => {
              const isIdentityAuto = task.category === 'Identity' && Boolean(targetEmployee?.employeeCode);
              const isRulesAuto = task.category === 'Rules' && Boolean(targetEmployee?.policiesAcceptedAt);
              const isDone = isIdentityAuto || isRulesAuto || task.completed;

              return (
                <div className="checklist-item" key={task.id}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={16} />
                    <div>
                      <b>{task.title}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {task.category}
                      </div>
                    </div>
                  </div>
                  {isIdentityAuto || isRulesAuto ? (
                    <Pill tone="green">Completed</Pill>
                  ) : (
                    <button
                      type="button"
                      className={`btn small ${isDone ? 'soft' : 'secondary'}`}
                      onClick={() => toggleOnboardingTask(task.id, !task.completed)}
                    >
                      {isDone ? 'Completed' : 'Mark done'}
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <p className="muted">No pending onboarding steps for this member.</p>
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Company rules &amp; handbook</h2>
            <Pill tone={targetEmployee?.policiesAcceptedAt ? 'green' : 'orange'}>
              {targetEmployee?.policiesAcceptedAt
                ? `Accepted ${targetEmployee.policiesAcceptedAt}`
                : 'Acknowledgment pending'}
            </Pill>
          </div>
          <ul style={{ margin: '0 0 14px', paddingLeft: 18, color: 'var(--muted)' }}>
            {COMPANY_RULES.map((rule) => (
              <li key={rule} style={{ marginBottom: 8 }}>
                {rule}
              </li>
            ))}
          </ul>
          {!targetEmployee?.policiesAcceptedAt && !isHrOrAdmin && (
            <button type="button" className="btn small" onClick={acceptPolicies}>
              <ShieldCheck size={14} /> Acknowledge company rules
            </button>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>{isHrOrAdmin ? `${targetEmployee?.name || 'Employee'} · Documents vault` : 'My documents vault'}</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {targetEmployee?.bankAccountNumber && (
              <Pill tone="green">
                Bank: {targetEmployee.bankName} ••••{targetEmployee.bankAccountNumber.slice(-4)}
              </Pill>
            )}
            <Pill tone="blue">{targetDocs.length} uploaded</Pill>
          </div>
        </div>

        <form onSubmit={handleUpload}>
          <div className="upload-bar">
            <input
              type="text"
              className="upload-title-input"
              placeholder={DOC_PLACEHOLDERS[docType] || 'Document title'}
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
            />
            <select value={docType} onChange={(e) => setDocType(e.target.value)}>
              <option value="ID Proof">ID Proof</option>
              <option value="Resume">Resume</option>
              <option value="Certificate">Certificate</option>
              <option value="Bank Details">Bank Details</option>
              <option value="Offer Letter">Offer Letter</option>
              <option value="Other">Other</option>
            </select>
            <label className="file-picker-btn" title={fileName || 'Attach file'}>
              <Paperclip size={14} />
              <span>{fileName || 'Choose file'}</span>
              <input type="file" onChange={handleFileChange} />
            </label>
            <button type="submit" className="btn small">
              <Upload size={14} /> {docType === 'Bank Details' ? 'Save bank details' : 'Upload'}
            </button>
          </div>

          {docType === 'Bank Details' && (
            <div
              className="letter-meta"
              style={{ marginTop: 0, marginBottom: 16, border: '1px solid var(--brand-border)' }}
            >
              <div className="field" style={{ marginBottom: 0 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Landmark size={13} /> Bank Name *
                </label>
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC Bank / SBI"
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Account Number *</label>
                <input
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="e.g. 50100234567890"
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>IFSC Code *</label>
                <input
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  placeholder="e.g. HDFC0001234"
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>PAN Number</label>
                <input
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value)}
                  placeholder="e.g. ABCDE1234F"
                />
              </div>
            </div>
          )}
        </form>

        {targetDocs.length ? (
          targetDocs.map((doc) => (
            <div className="checklist-item" key={doc.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FileText size={16} />
                <div>
                  <b>{doc.title}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {doc.docType} · {doc.fileName || 'Document'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Pill tone={doc.verified ? 'green' : 'orange'}>
                  {doc.verified ? 'Verified by HR' : 'Pending verification'}
                </Pill>
                {doc.fileUrl && (
                  <a
                    className="btn small secondary"
                    href={doc.fileUrl}
                    download={doc.fileName || 'document'}
                  >
                    Download
                  </a>
                )}
                {isHrOrAdmin && (
                  <button
                    type="button"
                    className="btn small soft"
                    onClick={() => verifyDocument(doc.id, !doc.verified)}
                  >
                    {doc.verified ? 'Unverify' : 'Verify'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() => deleteDocument(doc.id)}
                  aria-label="Delete document"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="muted">No documents uploaded yet.</p>
        )}
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Portal modules &amp; documents guide</h2>
        </div>
        <DataTable headers={['Module', 'Documents', 'What it takes from them']}>
          {rows.map(([mod, docs, detail]) => (
            <tr key={mod}>
              <td>
                <b>{mod}</b>
              </td>
              <td>{docs}</td>
              <td>{detail}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
}
