import { useState } from 'react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import Modal from '../../../components/ui/Modal';

export default function InviteMemberModal({ onClose }) {
  const { invitations, createInvitationRecord } = useWorkspace();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [access, setAccess] = useState('employee');
  const [salary, setSalary] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showToast('Enter a valid email address');
      return;
    }
    if (invitations.some((i) => i.email === cleanEmail && i.status === 'Pending')) {
      showToast('A pending invitation already exists for this email');
      return;
    }

    const { link } = createInvitationRecord(cleanEmail, access, Number(salary) || 0);
    onClose();

    const subject = encodeURIComponent('You are invited to join WorkTrack');
    const body = encodeURIComponent(
      `You have been invited to join the WorkTrack workspace.\n\nAccess: ${
        access === 'admin' ? 'Admin' : access === 'hr' ? 'HR' : 'Employee'
      }\n\nOpen your invitation link: ${link}`
    );
    showToast('Invitation created. Your email app will open to send it.');
    window.location.href = `mailto:${encodeURIComponent(cleanEmail)}?subject=${subject}&body=${body}`;
  }

  return (
    <Modal title="Invite a team member" onClose={onClose}>
      <p className="muted" style={{ marginTop: -8 }}>
        Send an invitation to join this WorkTrack workspace.
      </p>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>Email address *</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
          />
        </div>
        <div className="field">
          <label>Access type *</label>
          <select value={access} onChange={(e) => setAccess(e.target.value)}>
            <option value="employee">Employee</option>
            <option value="hr">HR</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="field">
          <label>Monthly salary (₹)</label>
          <input
            type="number"
            min="0"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
          />
        </div>
        <p className="muted" style={{ fontSize: 12 }}>
          The invited employee will enter their job title and department after opening the invitation.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn">
            Create invitation
          </button>
        </div>
      </form>
    </Modal>
  );
}
