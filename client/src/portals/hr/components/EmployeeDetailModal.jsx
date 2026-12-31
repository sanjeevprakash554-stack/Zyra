import { useState } from 'react';
import { CheckCircle2, FileText, Paperclip, Trash2, Upload } from 'lucide-react';
import { DEPARTMENTS } from '../../../seed/user.seed';
import { useWorkspace } from '../../../context/WorkspaceContext';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';

export default function EmployeeDetailModal({ employee, onClose }) {
  const {
    staff,
    documents,
    onboardingTasks,
    updateEmployeeRecord,
    uploadDocument,
    verifyDocument,
    deleteDocument,
    toggleOnboardingTask,
  } = useWorkspace();

  const staffMember = staff.find((s) => s.id === employee.id || s.n === employee.name);
  const [tab, setTab] = useState('profile');

  const [employeeCode, setEmployeeCode] = useState(employee.employeeCode || '');
  const [fullName, setFullName] = useState(employee.name || '');
  const [department, setDepartment] = useState(employee.department || 'General');
  const [jobTitle, setJobTitle] = useState(employee.jobTitle || '');
  const [phone, setPhone] = useState(employee.phone || '');
  const [address, setAddress] = useState(employee.address || '');
  const [emergencyContact, setEmergencyContact] = useState(employee.emergencyContact || '');
  const [joiningDate, setJoiningDate] = useState(employee.joiningDate || staffMember?.j || '');
  const [monthlySalary, setMonthlySalary] = useState(String(staffMember?.s ?? 0));
  const [bankName, setBankName] = useState(employee.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(employee.bankAccountNumber || '');
  const [ifscCode, setIfscCode] = useState(employee.ifscCode || '');
  const [panNumber, setPanNumber] = useState(employee.panNumber || '');

  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('ID Proof');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');

  const empDocs = documents.filter((d) => d.userId === employee.id || d.employeeName === employee.name);
  const empTasks = onboardingTasks.filter((t) => t.userId === employee.id);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (!docTitle) setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setFileUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    await updateEmployeeRecord(employee.id, {
      employeeCode,
      fullName,
      department,
      jobTitle,
      phone,
      address,
      emergencyContact,
      bankName,
      bankAccountNumber,
      ifscCode,
      panNumber,
      joiningDate: joiningDate || undefined,
      monthlySalary: Number(monthlySalary) || 0,
    });
    onClose();
  }

  async function handleUploadDoc(e) {
    e.preventDefault();
    if (!docTitle.trim()) return;
    await uploadDocument({
      userId: employee.id,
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
    <Modal title={`${employee.name} · ${employee.employeeCode || 'Employee Record'}`} onClose={onClose} wide>
      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'profile' ? 'active' : ''}`}
          onClick={() => setTab('profile')}
        >
          Profile &amp; Contact
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'documents' ? 'active' : ''}`}
          onClick={() => setTab('documents')}
        >
          Documents ({empDocs.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'onboarding' ? 'active' : ''}`}
          onClick={() => setTab('onboarding')}
        >
          Onboarding ({empTasks.filter((t) => t.completed).length}/{empTasks.length || 0})
        </button>
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile}>
          <div className="grid two">
            <div className="field">
              <label>Employee ID</label>
              <input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} placeholder="ZYR-0001" />
            </div>
            <div className="field">
              <label>Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="field">
              <label>Department</label>
              <select value={department} onChange={(e) => setDepartment(e.target.value)}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value="Management">Management</option>
                <option value="General">General</option>
              </select>
            </div>
            <div className="field">
              <label>Job Title</label>
              <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
            </div>
            <div className="field">
              <label>Joining Date</label>
              <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Emergency Contact</label>
              <input
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Name & phone number"
              />
            </div>
            <div className="field">
              <label>Monthly Salary (₹)</label>
              <input
                type="number"
                min="0"
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label>Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City, State" />
          </div>
          <div className="grid two">
            <div className="field">
              <label>Bank Name</label>
              <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. HDFC Bank" />
            </div>
            <div className="field">
              <label>Account Number</label>
              <input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} placeholder="Account number" />
            </div>
            <div className="field">
              <label>IFSC Code</label>
              <input value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} placeholder="e.g. HDFC0001234" />
            </div>
            <div className="field">
              <label>PAN Number</label>
              <input value={panNumber} onChange={(e) => setPanNumber(e.target.value)} placeholder="e.g. ABCDE1234F" />
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn">
              Save record
            </button>
          </div>
        </form>
      )}

      {tab === 'documents' && (
        <div>
          <form onSubmit={handleUploadDoc} style={{ marginBottom: 16 }}>
            <div className="grid two">
              <div className="field">
                <label>Document Title *</label>
                <input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. Aadhaar Card, Degree Certificate"
                />
              </div>
              <div className="field">
                <label>Document Type</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="ID Proof">ID Proof</option>
                  <option value="Resume">Resume</option>
                  <option value="Certificate">Certificate</option>
                  <option value="Offer Letter">Offer Letter</option>
                  <option value="Bank Details">Bank Details</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="upload-bar" style={{ marginBottom: 0 }}>
              <label className="file-picker-btn" title={fileName || 'Attach file'}>
                <Paperclip size={14} />
                <span>{fileName || 'Choose file'}</span>
                <input type="file" onChange={handleFileChange} />
              </label>
              <button type="submit" className="btn small">
                <Upload size={14} /> Upload document
              </button>
            </div>
          </form>

          {empDocs.length ? (
            empDocs.map((doc) => (
              <div className="checklist-item" key={doc.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FileText size={16} />
                  <div>
                    <b>{doc.title}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {doc.docType} · {doc.fileName || 'Attached'} · {doc.uploadedAt || ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Pill tone={doc.verified ? 'green' : 'orange'}>
                    {doc.verified ? 'Verified' : 'Pending'}
                  </Pill>
                  {doc.fileUrl && (
                    <a className="btn small secondary" href={doc.fileUrl} download={doc.fileName || 'document'}>
                      Download
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn small soft"
                    onClick={() => verifyDocument(doc.id, !doc.verified)}
                  >
                    {doc.verified ? 'Unverify' : 'Verify'}
                  </button>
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
      )}

      {tab === 'onboarding' && (
        <div>
          <div className="letter-meta" style={{ marginTop: 0 }}>
            <div>
              <span className="muted">Official Employee ID</span>
              <div>
                <b>{employee.employeeCode || 'Assigned on onboarding'}</b>
              </div>
            </div>
            <div>
              <span className="muted">Company Rules Acknowledged</span>
              <div>
                <b>{employee.policiesAcceptedAt ? `Accepted (${employee.policiesAcceptedAt})` : 'Pending'}</b>
              </div>
            </div>
          </div>

          {empTasks.length ? (
            empTasks.map((task) => (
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
                <button
                  type="button"
                  className={`btn small ${task.completed ? 'soft' : 'secondary'}`}
                  onClick={() => toggleOnboardingTask(task.id, !task.completed)}
                >
                  {task.completed ? 'Completed' : 'Mark complete'}
                </button>
              </div>
            ))
          ) : (
            <p className="muted">No onboarding checklist tasks for this member.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
