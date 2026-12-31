import { useState } from 'react';
import { FileText, LifeBuoy, MessageSquare, Printer } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import Modal from '../../components/ui/Modal';
import StatCard from '../../components/ui/StatCard';

export default function HelpdeskPage() {
  const { user, role } = useAuth();
  const { helpdeskTickets, createHelpdeskTicket, updateHelpdeskTicket } = useWorkspace();
  const { showToast } = useToast();

  const [filterCat, setFilterCat] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState('Question');
  const [letterType, setLetterType] = useState('Address Proof Letter');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [description, setDescription] = useState('');

  const [replyTicket, setReplyTicket] = useState(null);
  const [replyStatus, setReplyStatus] = useState('In Progress');
  const [hrResponse, setHrResponse] = useState('');
  const [letterTicket, setLetterTicket] = useState(null);

  const visibleTickets =
    role === ROLES.USER
      ? helpdeskTickets.filter(
          (t) => t.userId === user?.id || t.employeeName === (user?.fullName || 'Teenu S')
        )
      : helpdeskTickets;

  const filtered =
    filterCat === 'All'
      ? visibleTickets
      : visibleTickets.filter((t) => t.category === filterCat);

  async function handleCreate(e) {
    e.preventDefault();
    if (!subject.trim()) {
      showToast('Enter a subject');
      return;
    }
    await createHelpdeskTicket({
      category,
      letterType: category === 'Letter Request' ? letterType : '',
      subject: subject.trim(),
      priority,
      description: description.trim(),
    });
    setSubject('');
    setDescription('');
    setModalOpen(false);
  }

  function openReply(ticket) {
    setReplyTicket(ticket);
    setReplyStatus(ticket.status === 'Open' ? 'In Progress' : ticket.status);
    setHrResponse(ticket.hrResponse || '');
  }

  async function handleReplySave(e) {
    e.preventDefault();
    if (!replyTicket) return;
    await updateHelpdeskTicket(replyTicket.id, {
      status: replyStatus,
      hrResponse: hrResponse.trim(),
    });
    setReplyTicket(null);
  }

  const openCount = visibleTickets.filter((t) => t.status === 'Open').length;
  const inProgCount = visibleTickets.filter((t) => t.status === 'In Progress').length;
  const letterCount = visibleTickets.filter((t) => t.category === 'Letter Request').length;
  const resolvedCount = visibleTickets.filter((t) => t.status === 'Resolved').length;

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>HR Helpdesk</h1>
          <div className="muted">
            Submit employee questions, complaints, and official HR letter requests.
          </div>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>
          ＋ New ticket / request
        </button>
      </div>

      <div className="grid stats">
        <StatCard label="Open tickets" value={openCount} note="Awaiting HR" icon={<LifeBuoy size={17} />} />
        <StatCard label="In progress" value={inProgCount} note="Being reviewed" icon={<MessageSquare size={17} />} />
        <StatCard label="Letter requests" value={letterCount} note="Official certificates" icon={<FileText size={17} />} />
        <StatCard label="Resolved" value={resolvedCount} note="Completed tickets" icon={<LifeBuoy size={17} />} />
      </div>

      <div className="card">
        <div className="tabs">
          {['All', 'Question', 'Complaint', 'Letter Request'].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tab-btn ${filterCat === cat ? 'active' : ''}`}
              onClick={() => setFilterCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <DataTable headers={['Employee', 'Category', 'Subject', 'Priority', 'Status', 'HR Response', 'Action']}>
          {filtered.length ? (
            filtered.map((t) => {
              const statusTone =
                t.status === 'Resolved' ? 'green' : t.status === 'In Progress' ? 'blue' : 'orange';
              const prioTone =
                t.priority === 'High' ? 'red' : t.priority === 'Medium' ? 'orange' : 'blue';
              return (
                <tr key={t.id}>
                  <td>
                    <b>{t.employeeName}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {t.createdAt}
                    </div>
                  </td>
                  <td>
                    <Pill tone="blue">{t.category}</Pill>
                    {t.letterType && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        {t.letterType}
                      </div>
                    )}
                  </td>
                  <td>
                    <b>{t.subject}</b>
                    {t.description && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        {t.description}
                      </div>
                    )}
                  </td>
                  <td>
                    <Pill tone={prioTone}>{t.priority}</Pill>
                  </td>
                  <td>
                    <Pill tone={statusTone}>{t.status}</Pill>
                  </td>
                  <td>{t.hrResponse || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {role !== ROLES.USER && (
                        <button className="btn small soft" onClick={() => openReply(t)}>
                          Respond
                        </button>
                      )}
                      {t.category === 'Letter Request' && (
                        <button
                          className="btn small secondary"
                          onClick={() => setLetterTicket(t)}
                        >
                          <FileText size={13} /> Letter
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={7} className="muted">
                No helpdesk tickets found.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {modalOpen && (
        <Modal title="Raise HR helpdesk ticket" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleCreate}>
            <div className="grid two">
              <div className="field">
                <label>Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="Question">Question</option>
                  <option value="Complaint">Complaint</option>
                  <option value="Letter Request">Letter Request</option>
                </select>
              </div>
              <div className="field">
                <label>Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            {category === 'Letter Request' && (
              <div className="field">
                <label>Requested Letter Type</label>
                <select value={letterType} onChange={(e) => setLetterType(e.target.value)}>
                  <option value="Address Proof Letter">Address Proof Letter</option>
                  <option value="Salary Certificate">Salary Certificate</option>
                  <option value="Employment Verification Letter">Employment Verification Letter</option>
                  <option value="Bonafide Certificate">Bonafide Certificate</option>
                </select>
              </div>
            )}

            <div className="field">
              <label>Subject *</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request"
              />
            </div>

            <div className="field">
              <label>Details</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add any extra context for HR"
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn">
                Submit ticket
              </button>
            </div>
          </form>
        </Modal>
      )}

      {replyTicket && (
        <Modal title={`Respond · ${replyTicket.subject}`} onClose={() => setReplyTicket(null)}>
          <form onSubmit={handleReplySave}>
            <div className="field">
              <label>Status</label>
              <select value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div className="field">
              <label>HR Response</label>
              <textarea
                value={hrResponse}
                onChange={(e) => setHrResponse(e.target.value)}
                placeholder="Write a resolution or update"
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setReplyTicket(null)}>
                Cancel
              </button>
              <button type="submit" className="btn">
                Update ticket
              </button>
            </div>
          </form>
        </Modal>
      )}

      {letterTicket && (
        <Modal title={letterTicket.letterType || 'HR Letter'} onClose={() => setLetterTicket(null)} wide>
          <div className="letter-box">
            <h3>{BRAND.NAME}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>
              {letterTicket.letterType || 'Official Employee Letter'}
            </div>
            <p>To Whom It May Concern,</p>
            <p>
              This is to confirm that <b>{letterTicket.employeeName}</b> (Employee ID:{' '}
              <b>{letterTicket.employeeCode || '—'}</b>) is a full-time employee in the{' '}
              <b>{letterTicket.department || 'General'}</b> department at <b>{BRAND.NAME}</b>.
            </p>
            <p>
              This letter is issued on employee request regarding: <b>{letterTicket.subject}</b>.
            </p>
            <p style={{ marginBottom: 0 }}>
              Authorized Signatory,
              <br />
              <b>Human Resources · {BRAND.NAME}</b>
            </p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setLetterTicket(null)}>
              Close
            </button>
            <button className="btn" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
