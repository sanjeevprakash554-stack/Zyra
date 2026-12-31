import { useState } from 'react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import InviteMemberModal from '../components/InviteMemberModal';
import BulkInviteModal from '../components/BulkInviteModal';

export default function EmployeesPage() {
  const { employees, invitations, completeDemoOnboarding } = useWorkspace();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const filtered = employees.filter((e) =>
    `${e.name} ${e.department} ${e.jobTitle} ${e.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const pendingInvites = invitations.filter((i) => i.status === 'Pending').length;

  function copyLink(link) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(link)
        .then(() => showToast('Invitation link copied'))
        .catch(() => window.prompt('Copy invitation link:', link));
    } else {
      window.prompt('Copy invitation link:', link);
    }
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Team &amp; invitations</h1>
          <div className="muted">Deploy HR, employees, and team members into your organization.</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn secondary" onClick={() => setBulkOpen(true)}>
            ＋ Bulk invite
          </button>
          <button className="btn" onClick={() => setInviteOpen(true)}>
            ＋ Invite HR / Member
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Team members</h2>
          <Pill tone="blue">{employees.length} members</Pill>
        </div>

        <div className="toolbar">
          <input
            placeholder="Search employees…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <DataTable headers={['Employee', 'Department', 'Job title', 'Status']}>
          {filtered.map((emp) => {
            const initials = emp.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const tone =
              emp.status === 'Present' || emp.status === 'Active'
                ? 'green'
                : emp.status === 'Invited'
                  ? 'blue'
                  : 'orange';
            return (
              <tr key={emp.id || emp.name}>
                <td>
                  <div className="person">
                    <div className="mini-avatar">{initials}</div>
                    <b>{emp.name}</b>
                  </div>
                </td>
                <td>{emp.department}</td>
                <td>{emp.jobTitle}</td>
                <td>
                  <Pill tone={tone}>{emp.status}</Pill>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Pending invitations</h2>
          <Pill tone="orange">{pendingInvites} pending</Pill>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Invitations created in this workspace appear here.
        </p>

        <DataTable
          headers={['Email', 'Workspace access', 'Job title', 'Invite status', 'Invite link']}
        >
          {invitations.length ? (
            invitations.map((inv) => (
              <tr key={inv.id}>
                <td>
                  <b>{inv.email}</b>
                </td>
                <td>{inv.access}</td>
                <td>{inv.jobTitle || '—'}</td>
                <td>
                  <Pill tone={inv.status === 'Completed' ? 'green' : 'orange'}>
                    {inv.status}
                  </Pill>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      className="btn small secondary"
                      onClick={() => copyLink(inv.link)}
                    >
                      Copy link
                    </button>
                    {inv.status === 'Pending' && (
                      <button
                        className="btn small soft"
                        onClick={() => completeDemoOnboarding(inv.id)}
                      >
                        Complete onboarding
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="muted">
                No invitations yet.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {inviteOpen && <InviteMemberModal onClose={() => setInviteOpen(false)} />}
      {bulkOpen && <BulkInviteModal onClose={() => setBulkOpen(false)} />}
    </div>
  );
}
